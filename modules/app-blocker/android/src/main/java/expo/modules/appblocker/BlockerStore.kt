package expo.modules.appblocker

import android.content.ComponentName
import android.content.Context
import android.content.SharedPreferences
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * The blocker's memory, saved on the phone (SharedPreferences) so it survives app restarts
 * and phone reboots. Both the watcher service and the JS module read and write here.
 *
 * Everything is keyed by *scope*:
 *  - "com.instagram.android"        → the whole app
 *  - "com.instagram.android:short"  → only its Reels / Shorts viewer
 *
 * - targets: daily limit in minutes per scope (an app can have either or both)
 * - usage:   milliseconds used today per scope (whole-app usage includes Reels time)
 * - extra:   extra milliseconds earned today per scope by paying tolls
 * - tolls:   tolls paid today per scope (later: makes the next toll harder)
 * - counts:  reels/shorts watched today per short scope
 * - health:  per app, how long it was used since its Reels viewer was last recognised
 *            (not daily; used by the safety net in [isRulesStale])
 * - idle_ms: phone-free time not yet collected as Bamboo (Phase 5a idle farming; not daily)
 * - off_since: when the screen last turned off (wall clock), until it turns on again
 * - days:    summaries of the last finished days (usage, extra, targets, off), for the midnight bonus
 * - off_ms:  how long blocking was switched off today (nothing is counted then, so that time must
 *            not look like time under the limits)
 * - blocking_off_since: when blocking was switched off, until it's on again
 * - alive_at: the last time the watcher was seen running (written about once a minute)
 *
 * Daily numbers reset automatically when the date changes.
 */
object BlockerStore {
  private const val PREFS = "mms_app_blocker"
  private const val KEY_TARGETS = "targets"
  private const val KEY_DAY = "day"
  private const val KEY_USAGE = "usage"
  private const val KEY_EXTRA = "extra"
  private const val KEY_TOLLS = "tolls"
  private const val KEY_COUNTS = "counts"
  private const val KEY_HEALTH = "health"
  private const val KEY_REMOTE_RULES = "remote_rules"
  private const val KEY_IDLE = "idle_ms"
  private const val KEY_DAYS = "days"
  private const val KEY_OFF_SINCE = "off_since"
  private const val KEY_BLOCKING_OFF_MS = "off_ms"
  private const val KEY_BLOCKING_OFF_SINCE = "blocking_off_since"
  private const val KEY_ALIVE_AT = "alive_at"

  /** 1 Bamboo per 10 min of phone-free time; the uncollected pile stops at 60 Bamboo. */
  const val IDLE_MS_PER_BAMBOO = 10 * 60_000L
  const val IDLE_PILE_MAX = 60
  private const val IDLE_CAP_MS = IDLE_MS_PER_BAMBOO * IDLE_PILE_MAX
  private const val DAYS_KEEP = 7

  /** A screen-off stretch counts only if it lasted at least this long. */
  const val IDLE_MIN_OFF_MS = 5 * 60_000L
  /** Only screen-off time between these hours (local time) counts, so sleep doesn't fill the pile. */
  const val IDLE_DAY_START_HOUR = 7
  const val IDLE_DAY_END_HOUR = 24

  private const val SHORT_SUFFIX = ":short"

  /**
   * Safety net: if an app with a Reels limit is used this long without its Reels viewer ever
   * being recognised, an app update has probably changed its layout. We then count the whole
   * app against the Reels limit and show a warning in Settings.
   */
  const val STALE_AFTER_MS = 3 * 60 * 60_000L

  fun shortScope(pkg: String) = pkg + SHORT_SUFFIX

  private fun prefs(ctx: Context): SharedPreferences =
    ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

  private fun readJson(p: SharedPreferences, key: String): JSONObject =
    try { JSONObject(p.getString(key, "{}") ?: "{}") } catch (_: Exception) { JSONObject() }

  /** Clears the daily counters if the date has changed since they were last written. */
  @Synchronized
  private fun ensureToday(ctx: Context): SharedPreferences {
    val p = prefs(ctx)
    val day = today()
    val oldDay = p.getString(KEY_DAY, null)
    if (oldDay != day) {
      // Keep a short summary of the day that just ended (the app turns it into Bamboo).
      val days = if (oldDay != null) withDaySummary(p, oldDay) else readDays(p)
      p.edit()
        .putString(KEY_DAYS, days.toString())
        .putString(KEY_DAY, day)
        .putString(KEY_USAGE, "{}")
        .putString(KEY_EXTRA, "{}")
        .putString(KEY_TOLLS, "{}")
        .putString(KEY_COUNTS, "{}")
        .putLong(KEY_BLOCKING_OFF_MS, 0L)
        .apply()
    }
    return p
  }

  // ---- was blocking switched on? -------------------------------------------

  /** Is our watcher switched on in Android's Accessibility settings? */
  fun isBlockingOn(ctx: Context): Boolean {
    val expected = ComponentName(ctx, BlockerService::class.java)
    val enabled = Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: ""
    return enabled.split(':').any { ComponentName.unflattenFromString(it) == expected }
  }

  /** The watcher is running (called about once a minute). */
  fun noteAlive(ctx: Context, now: Long) {
    prefs(ctx).edit().putLong(KEY_ALIVE_AT, now).apply()
  }

  /** The watcher was stopped. */
  @Synchronized
  fun blockingStopped(ctx: Context, now: Long) {
    val p = ensureToday(ctx)
    if (p.getLong(KEY_BLOCKING_OFF_SINCE, 0L) <= 0L) p.edit().putLong(KEY_BLOCKING_OFF_SINCE, now).apply()
  }

  /** The watcher started: the time since it stopped counts as off (not while the phone itself was off). */
  @Synchronized
  fun blockingStarted(ctx: Context, now: Long, bootedAt: Long) {
    val p = ensureToday(ctx)
    val since = p.getLong(KEY_BLOCKING_OFF_SINCE, 0L)
    val edit = p.edit().remove(KEY_BLOCKING_OFF_SINCE).putLong(KEY_ALIVE_AT, now)
    if (since > 0L) {
      val off = (now - maxOf(since, bootedAt, dayStart(today()))).coerceAtLeast(0L)
      edit.putLong(KEY_BLOCKING_OFF_MS, p.getLong(KEY_BLOCKING_OFF_MS, 0L) + off)
    }
    edit.apply()
  }

  /**
   * A force stop switches blocking off without telling us. So whenever the app reads its numbers it
   * checks the setting, and an unnoticed stop counts from the last time the watcher was seen.
   */
  @Synchronized
  private fun checkBlocking(ctx: Context) {
    val p = prefs(ctx)
    if (p.getLong(KEY_BLOCKING_OFF_SINCE, 0L) > 0L || isBlockingOn(ctx)) return
    val seen = p.getLong(KEY_ALIVE_AT, 0L)
    p.edit().putLong(KEY_BLOCKING_OFF_SINCE, if (seen > 0L) seen else dayStart(today())).apply()
  }

  /** How long blocking was off on [day], up to [now] (or the end of that day). */
  private fun offMs(p: SharedPreferences, day: String, now: Long): Long {
    val saved = p.getLong(KEY_BLOCKING_OFF_MS, 0L)
    val since = p.getLong(KEY_BLOCKING_OFF_SINCE, 0L)
    if (since <= 0L) return saved
    val start = dayStart(day)
    val end = Calendar.getInstance().apply { timeInMillis = start; add(Calendar.DAY_OF_MONTH, 1) }.timeInMillis
    return saved + (minOf(now, end) - maxOf(since, start)).coerceAtLeast(0L)
  }

  /** Local midnight at the start of "yyyy-MM-dd" (ms). */
  private fun dayStart(day: String): Long =
    try { SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(day)?.time ?: 0L } catch (_: Exception) { 0L }

  private fun readDays(p: SharedPreferences): JSONArray =
    try { JSONArray(p.getString(KEY_DAYS, "[]") ?: "[]") } catch (_: Exception) { JSONArray() }

  /** The saved day list plus [day]'s summary, keeping only the newest [DAYS_KEEP]. */
  private fun withDaySummary(p: SharedPreferences, day: String): JSONArray {
    val old = readDays(p)
    val all = mutableListOf<JSONObject>()
    for (i in 0 until old.length()) old.optJSONObject(i)?.let { if (it.optString("day") != day) all.add(it) }
    all.add(
      JSONObject()
        .put("day", day)
        .put("usage", readJson(p, KEY_USAGE))
        .put("extra", readJson(p, KEY_EXTRA))
        .put("targets", readJson(p, KEY_TARGETS))
        .put("off", offMs(p, day, System.currentTimeMillis()))
    )
    val out = JSONArray()
    all.takeLast(DAYS_KEEP).forEach { out.put(it) }
    return out
  }

  // ---- idle farming (Phase 5a) ---------------------------------------------

  /** The screen turned off: remember when (kept if already set, e.g. a second "off" event). */
  @Synchronized
  fun screenOff(ctx: Context, now: Long) {
    val p = prefs(ctx)
    if (p.getLong(KEY_OFF_SINCE, 0L) <= 0L) p.edit().putLong(KEY_OFF_SINCE, now).apply()
  }

  /**
   * The screen turned on: a stretch of at least [IDLE_MIN_OFF_MS] adds its daytime part
   * ([IDLE_DAY_START_HOUR]–[IDLE_DAY_END_HOUR]) to the pile, if the user has limits.
   * Returns the milliseconds added.
   */
  @Synchronized
  fun screenOn(ctx: Context, now: Long): Long {
    val p = prefs(ctx)
    val since = p.getLong(KEY_OFF_SINCE, 0L)
    if (since <= 0L) return 0L
    p.edit().remove(KEY_OFF_SINCE).apply()
    // A clock change backwards, or a too-short break: nothing.
    if (now - since < IDLE_MIN_OFF_MS || !hasTargets(ctx)) return 0L
    val ms = daytimeMs(since, now)
    addIdle(ctx, ms)
    return ms
  }

  /** How much of [start]..[end] (wall clock ms) falls inside the daily counting hours, local time. */
  fun daytimeMs(start: Long, end: Long): Long {
    if (end <= start) return 0L
    var total = 0L
    val day = Calendar.getInstance().apply {
      timeInMillis = start
      set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }
    while (day.timeInMillis < end) {
      val from = (day.clone() as Calendar).apply { set(Calendar.HOUR_OF_DAY, IDLE_DAY_START_HOUR) }.timeInMillis
      val next = (day.clone() as Calendar).apply { add(Calendar.DAY_OF_MONTH, 1) }
      val to = if (IDLE_DAY_END_HOUR >= 24) next.timeInMillis
        else (day.clone() as Calendar).apply { set(Calendar.HOUR_OF_DAY, IDLE_DAY_END_HOUR) }.timeInMillis
      total += (minOf(end, to) - maxOf(start, from)).coerceAtLeast(0L)
      day.timeInMillis = next.timeInMillis
    }
    return total
  }

  /** Adds phone-free time to the pile. Stops at the cap. */
  @Synchronized
  fun addIdle(ctx: Context, millis: Long) {
    if (millis <= 0) return
    val p = prefs(ctx)
    val now = p.getLong(KEY_IDLE, 0L)
    if (now >= IDLE_CAP_MS) return
    p.edit().putLong(KEY_IDLE, (now + millis).coerceAtMost(IDLE_CAP_MS)).apply()
  }

  /** Removes [bamboo] Bamboo worth of clean time (it was collected); the remainder stays. */
  @Synchronized
  fun takeIdle(ctx: Context, bamboo: Int) {
    val p = prefs(ctx)
    val left = (p.getLong(KEY_IDLE, 0L) - bamboo.coerceAtLeast(0) * IDLE_MS_PER_BAMBOO).coerceAtLeast(0L)
    p.edit().putLong(KEY_IDLE, left).apply()
  }

  /** { "idleMs": n, "days": [{ "day", "usage", "extra", "targets", "off" }, ...] } */
  fun economyJson(ctx: Context): String {
    checkBlocking(ctx)
    val p = ensureToday(ctx)
    return JSONObject().put("idleMs", p.getLong(KEY_IDLE, 0L)).put("days", readDays(p)).toString()
  }

  fun hasTargets(ctx: Context): Boolean = readJson(prefs(ctx), KEY_TARGETS).length() > 0

  // ---- targets -------------------------------------------------------------

  /** JSON object: { "com.instagram.android:short": 15, "com.android.chrome": 30, ... } (minutes) */
  fun getTargetsJson(ctx: Context): String = readJson(prefs(ctx), KEY_TARGETS).toString()

  fun setTargetsJson(ctx: Context, json: String) {
    val clean = JSONObject()
    val input = JSONObject(json)
    input.keys().forEach { scope ->
      val minutes = input.optInt(scope, 0)
      if (minutes > 0) clean.put(scope, minutes)
    }
    prefs(ctx).edit().putString(KEY_TARGETS, clean.toString()).apply()
  }

  fun limitMinutes(ctx: Context, scope: String): Int? {
    val targets = readJson(prefs(ctx), KEY_TARGETS)
    return if (targets.has(scope)) targets.optInt(scope) else null
  }

  /** True if the app has any limit (whole app, Reels, or both). */
  fun isTracked(ctx: Context, pkg: String): Boolean {
    val targets = readJson(prefs(ctx), KEY_TARGETS)
    return targets.has(pkg) || targets.has(shortScope(pkg))
  }

  // ---- daily usage ---------------------------------------------------------

  @Synchronized
  fun addUsage(ctx: Context, scope: String, millis: Long) {
    if (millis <= 0) return
    val p = ensureToday(ctx)
    val usage = readJson(p, KEY_USAGE)
    usage.put(scope, usage.optLong(scope, 0L) + millis)
    p.edit().putString(KEY_USAGE, usage.toString()).apply()
  }

  fun usedMillis(ctx: Context, scope: String): Long = readJson(ensureToday(ctx), KEY_USAGE).optLong(scope, 0L)

  /** One more reel/short watched. */
  @Synchronized
  fun addCount(ctx: Context, scope: String) {
    val p = ensureToday(ctx)
    val counts = readJson(p, KEY_COUNTS)
    counts.put(scope, counts.optInt(scope, 0) + 1)
    p.edit().putString(KEY_COUNTS, counts.toString()).apply()
  }

  fun count(ctx: Context, scope: String): Int = readJson(ensureToday(ctx), KEY_COUNTS).optInt(scope, 0)

  /** True when the scope has a limit and today's use has reached it plus earned extra time. */
  fun isOverLimit(ctx: Context, scope: String): Boolean {
    val limit = limitMinutes(ctx, scope) ?: return false
    val p = ensureToday(ctx)
    val used = readJson(p, KEY_USAGE).optLong(scope, 0L)
    val extra = readJson(p, KEY_EXTRA).optLong(scope, 0L)
    return used >= limit * 60_000L + extra
  }

  /**
   * Adds earned minutes to a scope's allowance for today. [countToll] = a toll was paid (makes
   * the next toll longer); false for banked practice minutes.
   */
  @Synchronized
  fun grant(ctx: Context, scope: String, minutes: Int, countToll: Boolean = true) {
    val p = ensureToday(ctx)
    val extra = readJson(p, KEY_EXTRA)
    extra.put(scope, extra.optLong(scope, 0L) + minutes * 60_000L)
    val edit = p.edit().putString(KEY_EXTRA, extra.toString())
    if (countToll) {
      val tolls = readJson(p, KEY_TOLLS)
      tolls.put(scope, tolls.optInt(scope, 0) + 1)
      edit.putString(KEY_TOLLS, tolls.toString())
    }
    edit.apply()
  }

  // ---- rule health (safety net) -------------------------------------------

  /** The Reels viewer was recognised: detection works for this app. */
  @Synchronized
  fun noteRuleMatch(ctx: Context, pkg: String) {
    val p = prefs(ctx)
    val health = readJson(p, KEY_HEALTH)
    if (health.optLong(pkg, 0L) == 0L) return
    health.put(pkg, 0L)
    p.edit().putString(KEY_HEALTH, health.toString()).apply()
  }

  /** The app was used for [millis] without the Reels viewer being recognised. */
  @Synchronized
  fun addRuleMiss(ctx: Context, pkg: String, millis: Long) {
    if (millis <= 0) return
    val p = prefs(ctx)
    val health = readJson(p, KEY_HEALTH)
    val before = health.optLong(pkg, 0L)
    if (before >= STALE_AFTER_MS) return // already flagged; no need to keep writing
    health.put(pkg, before + millis)
    p.edit().putString(KEY_HEALTH, health.toString()).apply()
  }

  /** New detection rules for this app: forget the misses counted with the old ones. */
  @Synchronized
  fun resetRuleHealth(ctx: Context, pkg: String) {
    val p = prefs(ctx)
    val health = readJson(p, KEY_HEALTH)
    if (!health.has(pkg)) return
    health.remove(pkg)
    p.edit().putString(KEY_HEALTH, health.toString()).apply()
  }

  // ---- downloaded Reels/Shorts rules (see ShortFormRules.setRemote) --------

  fun getRemoteRulesJson(ctx: Context): String? = prefs(ctx).getString(KEY_REMOTE_RULES, null)

  fun setRemoteRulesJson(ctx: Context, json: String) {
    prefs(ctx).edit().putString(KEY_REMOTE_RULES, json).apply()
  }

  fun isRulesStale(ctx: Context, pkg: String): Boolean =
    readJson(prefs(ctx), KEY_HEALTH).optLong(pkg, 0L) >= STALE_AFTER_MS

  /**
   * { "day", "usage": {scope: ms}, "extra": {scope: ms}, "tolls": {scope: n},
   *   "counts": {scope: n}, "stale": [pkg, ...], "off": ms }
   */
  fun todayJson(ctx: Context): String {
    checkBlocking(ctx)
    val p = ensureToday(ctx)
    val stale = JSONArray()
    val health = readJson(p, KEY_HEALTH)
    health.keys().forEach { pkg -> if (health.optLong(pkg, 0L) >= STALE_AFTER_MS) stale.put(pkg) }
    return JSONObject()
      .put("day", p.getString(KEY_DAY, today()))
      .put("usage", readJson(p, KEY_USAGE))
      .put("extra", readJson(p, KEY_EXTRA))
      .put("tolls", readJson(p, KEY_TOLLS))
      .put("counts", readJson(p, KEY_COUNTS))
      .put("stale", stale)
      .put("off", offMs(p, today(), System.currentTimeMillis()))
      .toString()
  }
}
