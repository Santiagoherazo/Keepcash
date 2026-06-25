package com.keepcash.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Plugin de Capacitor que expone el método updateWidget() a JavaScript.
 *
 * Uso desde la app web:
 *   // El plugin ya viene registrado en MainActivity
 *   (window as any).KeepCashWidgetPlugin?.updateWidget({
 *     balance: '$1,234,567',
 *     ingresos: '$2,000,000',
 *     egresos: '$765,433',
 *     mes: 'junio 2026'
 *   })
 */
@CapacitorPlugin(name = "KeepCashWidget")
public class KeepCashWidgetPlugin extends Plugin {

    @PluginMethod
    public void updateWidget(PluginCall call) {
        String balance = call.getString("balance", "—");
        String ingresos = call.getString("ingresos", "—");
        String egresos = call.getString("egresos", "—");
        String mes = call.getString("mes", "");

        KeepCashWidget.updateWidgetData(getContext(), balance, ingresos, egresos, mes);

        JSObject result = new JSObject();
        result.put("success", true);
        call.resolve(result);
    }
}
