package expo.modules.appblocker

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Process
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

/**
 * Reads Android's own record of app use, for the Stats tab (Phase 6b). It needs "Usage access",
 * which the user turns on in Android's settings; the blocker itself never depends on it.
 *
 * Android keeps two kinds of records:
 *  - [buckets]: totals per app for whole months and weeks (months go back about half a year).
 *    Used for the "before your limits" average.
 *  - [days]: a log of every "app came to the front / left the front" moment, kept for about ten
 *    days. Added up here into exact time per app per calendar day.
 *
 * Only apps with a launcher icon are returned (no system parts, no home screen).
 */
object UsageHistory {
  private const val DAY_MS = 24 * 60 * 60_000L

  /** Event numbers from UsageEvents.Event; the named constants need Android 9/10. */
  private const val RESUMED = 1
  private const val PAUSED = 2
  private const val SCREEN_OFF = 16
  private const val STOPPED = 23
  private const val SHUTDOWN = 26
  private const val STARTUP = 27

  fun hasAccess(ctx: Context): Boolean {
    val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= 29) {
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
    } else {
      @Suppress("DEPRECATION")
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  private fun manager(ctx: Context) = ctx.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager

  /** Apps with a launcher icon, without the home screen itself. */
  private fun countedApps(ctx: Context): Set<String> {
    val pm = ctx.packageManager
    val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    val home = pm.resolveActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)?.activityInfo?.packageName
    return pm.queryIntentActivities(launcher, 0).map { it.activityInfo.packageName }.filter { it != home }.toSet()
  }

  /** { "months": [{ "start", "end", "apps": { pkg: ms } }], "weeks": [...] }, oldest first. */
  fun bucketsJson(ctx: Context): String {
    val out = JSONObject().put("months", JSONArray()).put("weeks", JSONArray())
    if (!hasAccess(ctx)) return out.toString()
    val apps = countedApps(ctx)
    val now = System.currentTimeMillis()
    out.put("months", read(ctx, apps, UsageStatsManager.INTERVAL_MONTHLY, now - 400 * DAY_MS, now))
    out.put("weeks", read(ctx, apps, UsageStatsManager.INTERVAL_WEEKLY, now - 60 * DAY_MS, now))
    return out.toString()
  }

  private fun read(ctx: Context, apps: Set<String>, interval: Int, from: Long, to: Long): JSONArray {
    class Bucket(val start: Long, var end: Long, val apps: HashMap<String, Long> = HashMap())
    val buckets = sortedMapOf<Long, Bucket>()
    for (s in manager(ctx).queryUsageStats(interval, from, to).orEmpty()) {
      // One entry per app; entries of the same period share their start time.
      val b = buckets.getOrPut(s.firstTimeStamp) { Bucket(s.firstTimeStamp, s.lastTimeStamp) }
      b.end = maxOf(b.end, s.lastTimeStamp)
      if (s.packageName in apps && s.totalTimeInForeground > 0) {
        b.apps[s.packageName] = (b.apps[s.packageName] ?: 0L) + s.totalTimeInForeground
      }
    }
    val out = JSONArray()
    for (b in buckets.values) {
      out.put(JSONObject().put("start", b.start).put("end", b.end).put("apps", JSONObject(b.apps as Map<*, *>)))
    }
    return out
  }

  /**
   * Exact time per app per local calendar day since [from]:
   * { "firstEvent": ms, "days": { "2026-12-14": { pkg: ms } } }.
   * An app counts while one of its screens is in front; the screen turning off ends it.
   */
  fun daysJson(ctx: Context, from: Long): String {
    val out = JSONObject().put("firstEvent", 0L).put("days", JSONObject())
    if (!hasAccess(ctx)) return out.toString()
    val apps = countedApps(ctx)
    val now = System.currentTimeMillis()
    val events = manager(ctx).queryEvents(from, now) ?: return out.toString()

    val days = HashMap<String, HashMap<String, Long>>()
    /** Screens in front right now, per app, and since when the app is in front. */
    val front = HashMap<String, HashSet<String>>()
    val since = HashMap<String, Long>()
    fun close(pkg: String, at: Long) {
      front.remove(pkg)
      since.remove(pkg)?.let { addSpan(days, pkg, it, at) }
    }

    var first = 0L
    val e = UsageEvents.Event()
    while (events.hasNextEvent()) {
      events.getNextEvent(e)
      if (first == 0L) first = e.timeStamp
      when (e.eventType) {
        SCREEN_OFF, SHUTDOWN, STARTUP -> {
          // A restart without a "shutdown" record (empty battery) may not say when it went off:
          // drop those open spans rather than count hours of a switched-off phone.
          if (e.eventType == STARTUP) {
            front.clear()
            since.clear()
          } else {
            since.keys.toList().forEach { close(it, e.timeStamp) }
          }
        }
        RESUMED -> {
          val pkg = e.packageName ?: continue
          if (pkg !in apps) continue
          front.getOrPut(pkg) { HashSet() }.add(e.className ?: "")
          if (pkg !in since) since[pkg] = e.timeStamp
        }
        PAUSED, STOPPED -> {
          val pkg = e.packageName ?: continue
          val screens = front[pkg] ?: continue
          screens.remove(e.className ?: "")
          if (screens.isEmpty()) close(pkg, e.timeStamp)
        }
      }
    }
    since.keys.toList().forEach { close(it, now) }

    val json = JSONObject()
    for ((day, used) in days) json.put(day, JSONObject(used as Map<*, *>))
    return out.put("firstEvent", first).put("days", json).toString()
  }

  /** Adds [start]..[end] to [pkg], split at local midnight. */
  private fun addSpan(days: HashMap<String, HashMap<String, Long>>, pkg: String, start: Long, end: Long) {
    var at = start
    while (at < end) {
      val c = Calendar.getInstance().apply { timeInMillis = at }
      val key = String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH))
      c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0)
      c.add(Calendar.DAY_OF_MONTH, 1)
      val to = minOf(end, c.timeInMillis)
      val day = days.getOrPut(key) { HashMap() }
      day[pkg] = (day[pkg] ?: 0L) + (to - at)
      at = to
    }
  }

  fun installedAt(ctx: Context): Long =
    try { ctx.packageManager.getPackageInfo(ctx.packageName, 0).firstInstallTime } catch (_: Exception) { System.currentTimeMillis() }
}
