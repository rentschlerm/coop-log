package com.rentschler.cooplog;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/** One daily alarm per job (feedings, water, eggs). A job already saved today stays quiet. */
public class Reminders extends BroadcastReceiver {
    private static final String FIRE = "com.rentschler.cooplog.FIRE";
    private static final String CHANNEL = "chores";
    private static final int SLOTS = 10;

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("coop", Context.MODE_PRIVATE);
    }

    private static JSONObject config(Context c) {
        try { return new JSONObject(prefs(c).getString("cfg", "{}")); }
        catch (Exception e) { return new JSONObject(); }
    }

    private static JSONObject job(JSONObject cfg, int i) {
        JSONArray list = cfg.optJSONArray("list");
        return list == null ? null : list.optJSONObject(i);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (FIRE.equals(i.getAction())) {
            JSONObject cfg = config(c);
            JSONObject job = job(cfg, i.getIntExtra("slot", 0));
            if (cfg.optBoolean("on") && job != null && !done(cfg, job.optString("id")) && !text(job).isEmpty()) show(c, i.getIntExtra("slot", 0), job);
        }
        scheduleAll(c);
    }

    private static String today() {
        Calendar d = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d-%02d", d.get(Calendar.YEAR), d.get(Calendar.MONTH) + 1, d.get(Calendar.DAY_OF_MONTH));
    }

    /** Cleaning jobs differ per day, so their text is looked up by date. Empty means nothing is due. */
    private static String text(JSONObject job) {
        JSONObject byDate = job.optJSONObject("byDate");
        return byDate == null ? job.optString("text") : byDate.optString(today());
    }

    private static boolean done(JSONObject cfg, String id) {
        JSONArray ids = cfg.optJSONArray("done");
        if (ids == null || !today().equals(cfg.optString("date"))) return false;
        for (int i = 0; i < ids.length(); i++) if (id.equals(ids.optString(i))) return true;
        return false;
    }

    static void scheduleAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        JSONObject cfg = config(c);
        for (int slot = 0; slot < SLOTS; slot++) {
            Intent i = new Intent(c, Reminders.class).setAction(FIRE).putExtra("slot", slot);
            PendingIntent pi = PendingIntent.getBroadcast(c, slot, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            JSONObject job = job(cfg, slot);
            int minute = job == null ? -1 : minutes(job.optString("time"));
            if (!cfg.optBoolean("on") || minute < 0) { am.cancel(pi); continue; }
            Calendar at = Calendar.getInstance();
            at.set(Calendar.HOUR_OF_DAY, minute / 60);
            at.set(Calendar.MINUTE, minute % 60);
            at.set(Calendar.SECOND, 0);
            at.set(Calendar.MILLISECOND, 0);
            if (at.getTimeInMillis() <= System.currentTimeMillis()) at.add(Calendar.DAY_OF_YEAR, 1);
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms())
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.getTimeInMillis(), pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.getTimeInMillis(), pi);
        }
    }

    private static int minutes(String t) {
        try {
            String[] p = t.split(":");
            return Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]);
        } catch (Exception e) { return -1; }
    }

    static void test(Context c) {
        JSONObject job = job(config(c), 0);
        if (job != null) show(c, 0, job);
    }

    private static void show(Context c, int slot, JSONObject job) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Feeding, water and eggs", NotificationManager.IMPORTANCE_HIGH);
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
            b = new Notification.Builder(c, CHANNEL);
        } else {
            b = new Notification.Builder(c).setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        }
        PendingIntent open = PendingIntent.getActivity(c, 0,
                new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        nm.notify(slot + 1, b.setSmallIcon(R.drawable.ic_note)
                .setContentTitle(job.optString("title"))
                .setContentText(text(job))
                .setStyle(new Notification.BigTextStyle().bigText(text(job)))
                .setColor(0xFF7D3219)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setContentIntent(open)
                .setAutoCancel(true)
                .build());
    }
}
