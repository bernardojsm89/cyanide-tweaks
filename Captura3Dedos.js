// Captura3Dedos.js  v1.0.0
// Toque con varios dedos en la pantalla de inicio = captura de pantalla.
// Un respring lo elimina por completo.
//
// @param: switch | activo | Activar gesto | true
// @param: number | dedos | Dedos | 3 | 2-5
// @param: switch | vibrar | Vibrar al capturar | true

(function () {
    "use strict";

    var TAG = "[Captura3Dedos] ";
    var KEY_GESTO = "vane.captura3dedos.gesto";
    var KEY_VIBRA = "vane.captura3dedos.vibracion";

    function di(t) { log(TAG + t); }
    function hay(p) {
        return p !== null && p !== undefined && p !== 0 &&
               p !== "" && p !== "0" && p !== "0x0";
    }
    // Falla cerrado: sin objeto valido no se sigue tocando SpringBoard.
    function exige(p, que) {
        if (!hay(p)) throw new Error("no disponible en este iOS: " + que);
        return p;
    }
    function responde(o, s) { return hay(o) && !!r_responds(o, s); }
    function main(o, s, a, b) { return r_msg2_main(o, s, a || 0, b || 0, 0, 0); }
    // Llama a un metodo sin argumentos solo si existe.
    function pide(o, s) { return responde(o, s) ? main(o, s) : 0; }

    function escenaPrincipal(app) {
        var e = pide(app, "embeddedDisplayWindowScene");
        if (!hay(e)) e = pide(pide(app, "windowSceneManager"), "embeddedDisplayWindowScene");
        return e;
    }

    function vistaInicio(app) {
        var c = pide(escenaPrincipal(app), "homeScreenController");
        var v = pide(pide(c, "homeScreenViewController"), "view");
        if (hay(v)) return v;
        di("ruta principal no disponible; pruebo la alternativa.");
        var ic = pide(r_class("SBIconController"), "sharedInstance");
        return pide(pide(pide(ic, "iconManager"), "rootFolderController"), "view");
    }

    // Devuelve {target, accion} para hacer la captura, o lanza un error.
    function accionCaptura(app) {
        if (responde(app, "takeScreenshot")) {
            di("metodo: takeScreenshot");
            return { target: app, accion: "takeScreenshot" };
        }
        if (responde(app, "takeScreenshotAndEdit:")) {
            // El gesto pasaria su propio puntero como BOOL, asi que se prepara
            // una invocacion con el argumento en 0 (sin abrir el editor).
            di("metodo: takeScreenshotAndEdit:");
            var op = main(exige(r_class("NSInvocationOperation"), "NSInvocationOperation"), "alloc");
            op = r_msg2_main(exige(op, "operacion"), "initWithTarget:selector:object:",
                             app, r_sel("takeScreenshotAndEdit:"), 0, 0);
            // op no se libera: el gesto no retiene su target.
            return { target: exige(main(exige(op, "operacion"), "invocation"), "invocacion"),
                     accion: "invoke" };
        }
        throw new Error("SpringBoard no tiene takeScreenshot ni takeScreenshotAndEdit:");
    }

    function quitarAnterior(dic, kGesto, kVibra) {
        var viejo = main(dic, "objectForKey:", kGesto);
        if (!hay(viejo)) return false;
        main(viejo, "setEnabled:", 0);
        var v = main(viejo, "view");
        if (hay(v)) main(v, "removeGestureRecognizer:", viejo);
        main(dic, "removeObjectForKey:", kGesto);
        main(dic, "removeObjectForKey:", kVibra);
        return true;
    }

    var cadenas = [];
    function texto(s) {
        var p = exige(r_nsstr(s), "NSString");
        cadenas.push(p);
        return p;
    }

    try {
        var app = exige(main(exige(r_class("SpringBoard"), "SpringBoard"), "sharedApplication"), "sharedApplication");
        var hilo = exige(main(exige(r_class("NSThread"), "NSThread"), "mainThread"), "mainThread");
        var dic = exige(main(hilo, "threadDictionary"), "threadDictionary");
        var kGesto = texto(KEY_GESTO), kVibra = texto(KEY_VIBRA);

        if (quitarAnterior(dic, kGesto, kVibra)) di("gesto anterior quitado.");

        if (!activo) {
            di("OK: gesto desactivado.");
            return;
        }

        var n = Math.round(Number(dedos));
        if (!(n >= 2 && n <= 5)) { di("valor de dedos no valido; uso 3."); n = 3; }

        // Todo se comprueba antes de crear o conectar nada.
        var vista = exige(vistaInicio(app), "vista de la pantalla de inicio");
        exige(responde(vista, "addGestureRecognizer:") ? 1 : 0, "addGestureRecognizer:");
        var captura = accionCaptura(app);

        var g = main(exige(r_class("UITapGestureRecognizer"), "UITapGestureRecognizer"), "alloc");
        g = exige(main(exige(g, "gesto"), "initWithTarget:action:", captura.target, r_sel(captura.accion)), "gesto");
        main(g, "setNumberOfTouchesRequired:", n);
        main(g, "setNumberOfTapsRequired:", 1);
        // No interferir con los toques normales sobre iconos.
        main(g, "setCancelsTouchesInView:", 0);
        main(g, "setDelaysTouchesEnded:", 0);

        if (vibrar) {
            var h = main(r_class("UIImpactFeedbackGenerator"), "alloc");
            if (hay(h)) h = main(h, "initWithStyle:", 1);
            if (responde(h, "impactOccurred")) {
                main(dic, "setObject:forKey:", h, kVibra);   // lo mantiene vivo
                main(h, "release");
                main(g, "addTarget:action:", h, r_sel("impactOccurred"));
            } else {
                di("vibracion no disponible; sigo sin ella.");
            }
        }

        main(dic, "setObject:forKey:", g, kGesto);
        main(vista, "addGestureRecognizer:", g);
        var puesta = main(g, "view");
        main(g, "release");
        if (!hay(puesta)) {
            quitarAnterior(dic, kGesto, kVibra);
            throw new Error("la vista no acepto el gesto");
        }
        di("OK: toca el inicio con " + n + " dedos para capturar.");
    } catch (e) {
        di("ERROR: " + e.message + ". No quedo ningun gesto activo.");
    } finally {
        for (var i = 0; i < cadenas.length; i++) r_msg2(cadenas[i], "release", 0, 0, 0, 0);
    }
})();
