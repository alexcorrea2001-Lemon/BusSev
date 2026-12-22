package es.bussev.app;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Puente app -> Android para los avisos que tienen que funcionar con la app cerrada:
 *  - aviso de llegada que se corrige solo (LlegadaReceiver);
 *  - «avísame cuando tenga que bajarme» (BajadaService).
 */
@CapacitorPlugin(name = "BusSevViaje")
public class ViajePlugin extends Plugin {
    private static ViajePlugin instancia;
    @Override public void load() { instancia = this; limpiarPasaporte(getContext()); }

    /* Desde la 2.3.0 no existe el Pasaporte: se borra lo que guardaba (viajes sin recoger, estado del seguimiento y canales de notificación) */
    static void limpiarPasaporte(Context c) {
        try {
            c.getSharedPreferences(LlegadaReceiver.PREFS, Context.MODE_PRIVATE).edit()
                    .remove("viajesPendientes").remove("auto").remove("latido").remove("autoEspera").remove("autoEsperaT").remove("previsto").remove("avisado").apply();
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) {
                    for (String id : new String[]{"bussev_logros", "bussev_auto", "bussev_auto_silencio", "bussev_auto16"}) nm.deleteNotificationChannel(id);
                    nm.cancel(7601);
                }
            }
        } catch (Exception ignored) { }
    }
    /* Avisa a la web (si la app está abierta, aunque sea de fondo) */
    static void emitir(String evento, String dato) {
        try {
            ViajePlugin p = instancia;
            if (p != null && p.getBridge() != null) p.getBridge().triggerWindowJSEvent(evento, "{\"id\":" + org.json.JSONObject.quote(dato) + "}");
        } catch (Exception ignored) { }
    }

    @PluginMethod
    public void vigilarLlegada(PluginCall call) {
        try {
            JSONObject x = new JSONObject();
            x.put("id", call.getData().optInt("id", 0));
            x.put("codigo", call.getString("codigo", ""));
            x.put("parada", call.getString("parada", ""));
            x.put("linea", call.getString("linea", ""));
            x.put("destino", call.getString("destino", ""));
            x.put("antes", call.getData().optInt("antes", 5));
            x.put("sonido", call.getString("sonido", "sistema"));
            long at = call.getData().optLong("at", System.currentTimeMillis());
            x.put("at", at);
            x.put("revisar", Math.min(at, System.currentTimeMillis() + 60_000L));
            LlegadaReceiver.poner(getContext(), x);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    /* Avisos que se repiten */
    @PluginMethod
    public void repetirLlegada(PluginCall call) {
        try {
            JSONObject r = new JSONObject();
            r.put("id", call.getData().optInt("id", 0));
            r.put("codigo", call.getString("codigo", "")); r.put("parada", call.getString("parada", ""));
            r.put("linea", call.getString("linea", "")); r.put("destino", call.getString("destino", ""));
            r.put("antes", call.getData().optInt("antes", 5)); r.put("hora", call.getData().optInt("hora", 480));
            r.put("dias", call.getArray("dias")); r.put("sonido", call.getString("sonido", "sistema"));
            JSObject viaje = call.getObject("viaje");
            if (viaje != null) r.put("viaje", viaje);
            LlegadaReceiver.ponerRegla(getContext(), r);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }
    @PluginMethod
    public void quitarRepetido(PluginCall call) {
        LlegadaReceiver.quitarRegla(getContext(), call.getData().optInt("id", 0));
        call.resolve();
    }

    /* Avisos quitados con el botón «Quitar aviso» de la notificación (la app los borra de su lista) */
    @PluginMethod
    public void llegadasQuitadas(PluginCall call) {
        JSArray ids = new JSArray();
        JSONArray q = LlegadaReceiver.recogerQuitados(getContext());
        for (int i = 0; i < q.length(); i++) ids.put(q.optInt(i));
        JSObject r = new JSObject();
        r.put("ids", ids);
        call.resolve(r);
    }

    /* Lo que la app acaba de recibir de TUSSAM para un aviso: el aviso usa el mismo dato que se ve en pantalla */
    @PluginMethod
    public void datoLlegada(PluginCall call) {
        LlegadaReceiver.datoApp(getContext(), call.getData().optInt("id", 0), call.getData().optInt("segundos", -1));
        call.resolve();
    }

    @PluginMethod
    public void quitarLlegada(PluginCall call) {
        int id = call.getData().optInt("id", 0);
        LlegadaReceiver.quitar(getContext(), id);
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) { nm.cancel(id); nm.cancel(LlegadaReceiver.idCuenta(id)); }
        call.resolve();
    }

    @PluginMethod
    public void empezarBajada(PluginCall call) {
        Context c = getContext();
        if (Build.VERSION.SDK_INT >= 23 && c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
                && c.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            call.reject("Hace falta el permiso de ubicación para saber por dónde vas.");
            return;
        }
        try {
            JSObject v = new JSObject();
            v.put("linea", call.getString("linea", ""));
            v.put("paradas", call.getArray("paradas"));
            v.put("inicio", System.currentTimeMillis());
            Intent i = new Intent(c, BajadaService.class).putExtra("viaje", v.toString());
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
            call.resolve();
        } catch (Exception e) { call.reject("No se ha podido empezar: " + e.getMessage()); }
    }

    @PluginMethod
    public void pararBajada(PluginCall call) {
        Context c = getContext();
        try { c.startService(new Intent(c, BajadaService.class).setAction(BajadaService.ACCION_PARAR)); }
        catch (Exception e) { c.getSharedPreferences(LlegadaReceiver.PREFS, Context.MODE_PRIVATE).edit().remove("bajada").apply(); }
        call.resolve();
    }

    @PluginMethod
    public void estadoBajada(PluginCall call) {
        JSObject r = new JSObject();
        String s = BajadaService.estado(getContext());
        r.put("activo", s != null);
        if (s != null) {
            try { r.put("viaje", new JSObject(s)); } catch (Exception ignored) { }
        }
        call.resolve(r);
    }

    /* Modo sensor (SensorService) */
    @PluginMethod
    public void empezarSensor(PluginCall call) {
        Context c = getContext();
        try {
            JSObject v = new JSObject();
            v.put("codigo", call.getString("codigo", ""));
            v.put("linea", call.getString("linea", ""));
            v.put("destino", call.getString("destino", ""));
            v.put("parada", call.getString("parada", ""));
            v.put("inicio", System.currentTimeMillis());
            Intent i = new Intent(c, SensorService.class).putExtra("sensor", v.toString());
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
            call.resolve();
        } catch (Exception e) { call.reject("No se ha podido empezar: " + e.getMessage()); }
    }

    @PluginMethod
    public void pararSensor(PluginCall call) {
        Context c = getContext();
        try { c.startService(new Intent(c, SensorService.class).setAction(SensorService.ACCION_PARAR)); }
        catch (Exception e) { c.getSharedPreferences(LlegadaReceiver.PREFS, Context.MODE_PRIVATE).edit().remove("sensor").apply(); }
        call.resolve();
    }

    @PluginMethod
    public void estadoSensor(PluginCall call) {
        JSObject r = new JSObject();
        String s = SensorService.estado(getContext());
        r.put("activo", s != null);
        if (s != null) { try { r.put("sensor", new JSObject(s)); } catch (Exception ignored) { } }
        call.resolve(r);
    }

    /* Dónde estás, SIN pedir permiso: si no lo hay, o no hay posición en 8 s, devuelve vacío */
    @PluginMethod
    public void dondeEstoy(final PluginCall call) {
        final Context c = getContext();
        if (!hayUbicacion(c)) { call.resolve(new JSObject()); return; }
        final android.location.LocationManager lm = (android.location.LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) { call.resolve(new JSObject()); return; }
        try {
            android.location.Location mejor = null;
            for (String p : lm.getProviders(true)) {
                android.location.Location l = lm.getLastKnownLocation(p);
                if (l != null && (mejor == null || l.getTime() > mejor.getTime())) mejor = l;
            }
            if (mejor != null && System.currentTimeMillis() - mejor.getTime() < 3 * 60_000L && (!mejor.hasAccuracy() || mejor.getAccuracy() <= 150)) {
                call.resolve(posicion(mejor)); return;
            }
            final android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
            final boolean[] hecho = {false};
            final android.location.LocationListener[] ll = new android.location.LocationListener[1];
            ll[0] = new android.location.LocationListener() {
                @Override public void onLocationChanged(android.location.Location l) {
                    if (hecho[0] || l == null || (l.hasAccuracy() && l.getAccuracy() > 150)) return;
                    hecho[0] = true;
                    try { lm.removeUpdates(this); } catch (Exception ignored) { }
                    call.resolve(posicion(l));
                }
                @Override public void onStatusChanged(String p, int s, android.os.Bundle b) { }
                @Override public void onProviderEnabled(String p) { }
                @Override public void onProviderDisabled(String p) { }
            };
            boolean alguno = false;
            for (String p : new String[]{android.location.LocationManager.GPS_PROVIDER, android.location.LocationManager.NETWORK_PROVIDER}) {
                if (lm.isProviderEnabled(p)) { lm.requestLocationUpdates(p, 1000, 0, ll[0], android.os.Looper.getMainLooper()); alguno = true; }
            }
            if (!alguno) { call.resolve(new JSObject()); return; }
            h.postDelayed(new Runnable() { public void run() {
                if (hecho[0]) return;
                hecho[0] = true;
                try { lm.removeUpdates(ll[0]); } catch (Exception ignored) { }
                call.resolve(new JSObject());
            } }, 8000);
        } catch (SecurityException e) { call.resolve(new JSObject()); }
    }
    private static JSObject posicion(android.location.Location l) {
        JSObject r = new JSObject();
        r.put("lat", l.getLatitude());
        r.put("lon", l.getLongitude());
        r.put("precision", l.hasAccuracy() ? l.getAccuracy() : -1);
        return r;
    }

    private static boolean hayUbicacion(Context c) {
        return Build.VERSION.SDK_INT < 23 || c.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
                || c.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }
}
