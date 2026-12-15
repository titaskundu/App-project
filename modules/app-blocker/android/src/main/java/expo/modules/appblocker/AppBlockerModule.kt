package expo.modules.appblocker

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

/**
 * The bridge between JavaScript and the blocker. Complex values are passed as JSON strings
 * (parsed by modules/app-blocker/index.ts) to keep the bridge simple and predictable.
 */
class AppBlockerModule : Module() {

  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }

  override fun definition() = ModuleDefinition {
    Name("AppBlocker")

    /** Is our watcher switched on in Android's Accessibility settings? */
    Function("isAccessibilityEnabled") { BlockerStore.isBlockingOn(context) }

    Function("openAccessibilitySettings") {
      context.startActivity(
        Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }

    /** JSON array of launchable apps: [{ "packageName": "...", "label": "..." }], sorted by name. */
    AsyncFunction("getInstalledAppsAsync") {
      val pm = context.packageManager
      val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      val apps = pm.queryIntentActivities(launcher, 0)
        .map { it.activityInfo.packageName to it.loadLabel(pm).toString() }
        .filter { (pkg, _) -> pkg != context.packageName }
        .distinctBy { it.first }
        .sortedBy { it.second.lowercase() }
      val out = JSONArray()
      apps.forEach { (pkg, label) -> out.put(JSONObject().put("packageName", pkg).put("label", label)) }
      out.toString()
    }

    /**
     * App icons for the given packages (JSON array in, JSON object out: { pkg: "file://…png" }).
     * Each icon is drawn once into a small PNG in the app's cache folder. The file name includes
     * the app's last update time, so a new icon after an app update gets a new file.
     * Apps that aren't installed (or are hidden from us) are left out.
     */
    AsyncFunction("getAppIconsAsync") { json: String ->
      val pm = context.packageManager
      val dir = File(context.cacheDir, "app-icons").apply { mkdirs() }
      val pkgs = JSONArray(json)
      val out = JSONObject()
      for (i in 0 until pkgs.length()) {
        val pkg = pkgs.getString(i)
        try {
          val updated = pm.getPackageInfo(pkg, 0).lastUpdateTime
          val file = File(dir, "${pkg}_$updated.png")
          if (!file.exists()) {
            val size = ICON_PX
            val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val icon = pm.getApplicationIcon(pkg)
            icon.setBounds(0, 0, size, size)
            icon.draw(Canvas(bitmap))
            FileOutputStream(file).use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
            bitmap.recycle()
          }
          out.put(pkg, Uri.fromFile(file).toString())
        } catch (e: Exception) {
          // Not installed or not visible to us: the app shows a letter instead.
        }
      }
      out.toString()
    }

    Function("getTargets") { BlockerStore.getTargetsJson(context) }

    Function("setTargets") { json: String -> BlockerStore.setTargetsJson(context, json) }

    Function("getToday") { BlockerStore.todayJson(context) }

    /** scope is a package ("com.instagram.android") or a Reels scope ("com.instagram.android:short"). */
    Function("grantMinutes") { scope: String, minutes: Int, countToll: Boolean ->
      BlockerStore.grant(context, scope, minutes, countToll)
    }

    /** Bamboo inputs (Phase 5a): { "idleMs": n, "days": [{ day, usage, extra, targets }] }. */
    Function("getEconomy") {
      BlockerStore.economyJson(context)
    }

    /** The idle pile was collected: removes that many Bamboo worth of clean time. */
    Function("takeIdle") { bamboo: Int ->
      BlockerStore.takeIdle(context, bamboo)
    }

    /** JSON object of apps whose Reels/Shorts can be limited separately: { pkg: "Reels" | "Shorts" }. */
    Function("getShortFormApps") {
      ShortFormRules.load(context)
      JSONObject(ShortFormRules.feedNames()).toString()
    }

    /**
     * Applies Reels/Shorts detection rules downloaded from Supabase (JSON array). They replace the
     * built-in rule for the same app and are saved, so they survive restarts. Returns how many
     * rules were accepted.
     */
    Function("setRemoteRules") { json: String -> ShortFormRules.setRemote(context, json) }

    // ---- Usage history for the Stats tab (Phase 6b, see UsageHistory.kt) ----

    /** Has the user allowed "Usage access" for us in Android's settings? */
    Function("hasUsageAccess") { UsageHistory.hasAccess(context) }

    /** Opens Android's "Usage access" page (our own entry where the phone supports that). */
    Function("openUsageAccessSettings") {
      val own = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:" + context.packageName))
      val list = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
      try {
        context.startActivity(own.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (e: Exception) {
        context.startActivity(list.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }

    /** Totals per app for past months and weeks (empty without Usage access). */
    AsyncFunction("getUsageBucketsAsync") { UsageHistory.bucketsJson(context) }

    /** Exact time per app per day since `from` (ms; Android keeps about ten days). */
    AsyncFunction("getUsageDaysAsync") { from: Double -> UsageHistory.daysJson(context, from.toLong()) }

    /** When this app was first installed (ms): limits can't be older than that. */
    Function("getInstalledAt") { UsageHistory.installedAt(context).toDouble() }

    /** Opens another app (used after a toll to go back to the app that was blocked). */
    Function("openApp") { pkg: String ->
      val intent = context.packageManager.getLaunchIntentForPackage(pkg)
      if (intent != null) {
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
      } else {
        false
      }
    }

    /** Sends the user to the Android home screen. */
    Function("goHome") {
      context.startActivity(
        Intent(Intent.ACTION_MAIN)
          .addCategory(Intent.CATEGORY_HOME)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }
  }

  private companion object {
    /** Icon size in pixels: sharp at up to ~48dp on a 3x screen. */
    const val ICON_PX = 144
  }
}
