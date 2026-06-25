package com.keepcash.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/**
 * KeepCash App Widget
 *
 * Muestra el balance del mes, ingresos y egresos en el widget de pantalla de inicio.
 *
 * Los datos se actualizan cuando:
 * 1. El usuario abre la app (MainActivity llama a updateWidgetData)
 * 2. Android pide una actualización (cada 30 min, definido en widget_info.xml)
 */
public class KeepCashWidget extends AppWidgetProvider {

    public static final String PREFS_NAME = "KeepCashWidgetPrefs";
    public static final String KEY_BALANCE = "balance";
    public static final String KEY_INGRESOS = "ingresos";
    public static final String KEY_EGRESOS = "egresos";
    public static final String KEY_MES = "mes";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String balance = prefs.getString(KEY_BALANCE, "—");
        String ingresos = prefs.getString(KEY_INGRESOS, "—");
        String egresos = prefs.getString(KEY_EGRESOS, "—");
        String mes = prefs.getString(KEY_MES, "");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_keepcash);

        views.setTextViewText(R.id.widget_balance, balance);
        views.setTextViewText(R.id.widget_ingresos, ingresos);
        views.setTextViewText(R.id.widget_egresos, egresos);
        views.setTextViewText(R.id.widget_mes, mes);

        // Tap en el widget abre la app
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_container, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    /**
     * Llama a este método desde JavaScript (via Capacitor plugin) para actualizar los datos.
     * Ver KeepCashWidgetPlugin.java para la integración.
     */
    public static void updateWidgetData(Context context, String balance, String ingresos, String egresos, String mes) {
        SharedPreferences.Editor editor = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit();
        editor.putString(KEY_BALANCE, balance);
        editor.putString(KEY_INGRESOS, ingresos);
        editor.putString(KEY_EGRESOS, egresos);
        editor.putString(KEY_MES, mes);
        editor.apply();

        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        android.content.ComponentName thisWidget = new android.content.ComponentName(context, KeepCashWidget.class);
        int[] allWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget);
        for (int widgetId : allWidgetIds) {
            updateAppWidget(context, appWidgetManager, widgetId);
        }
    }
}
