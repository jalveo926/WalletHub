const token = localStorage.getItem("token");
const moneda = new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" });
const fechaLarga = new Intl.DateTimeFormat("es-PA", { dateStyle: "long" });
const fechaBreve = new Intl.DateTimeFormat("es-PA", { day: "numeric", month: "short" });
const filtro = document.getElementById("combobox-filtro-tiempo");
const resumen = document.getElementById("resumen-periodo");
const estadoResumen = document.getElementById("resumen-estado");
const comparacion = document.getElementById("comparacion");
const panelGastos = document.getElementById("gastos-por-categoria");
const panelIngresos = document.getElementById("ingresos-por-categoria");
const coloresGastos = ["#b64e43", "#e88568", "#e5ad5f", "#984c71", "#bb778e", "#74467e"];
const coloresIngresos = ["#087a67", "#41af98", "#387fa0", "#89b862", "#5371b5", "#6a9995"];
const tiempoLimiteConsulta = 12000;
let solicitudResumen;

function obtenerRango(periodo) {
    const fin = new Date();
    const inicio = new Date(fin);

    if (periodo === "semana") {
        inicio.setDate(fin.getDate() - 7);
    } else {
        inicio.setDate(1);
        inicio.setMonth(fin.getMonth() - (periodo === "mes" ? 1 : 12));
        const ultimoDia = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0).getDate();
        inicio.setDate(Math.min(fin.getDate(), ultimoDia));
    }

    return { inicio, fin };
}

function fechaParaApi(fecha) {
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");
    return `${fecha.getFullYear()}-${mes}-${dia}`;
}

async function consultarDashboard(ruta, signal) {
    const peticion = new AbortController();
    const cancelar = () => peticion.abort();
    const temporizador = setTimeout(cancelar, tiempoLimiteConsulta);
    signal?.addEventListener("abort", cancelar, { once: true });
    if (signal?.aborted) cancelar();

    try {
        const respuesta = await fetch(`/api/${ruta}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: peticion.signal
        });

        if (respuesta.status === 401) cerrarSesion();
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
        return await respuesta.json();
    } finally {
        clearTimeout(temporizador);
        signal?.removeEventListener("abort", cancelar);
    }
}

function elemento(etiqueta, clase, texto = "") {
    const nodo = document.createElement(etiqueta);
    nodo.className = clase;
    nodo.textContent = texto;
    return nodo;
}

function mostrarEstadoCategoria(panel, mensaje) {
    const estado = panel.querySelector(".categoria-estado");
    estado.textContent = mensaje;
    estado.hidden = !mensaje;
    panel.querySelector(".categoria-contenido").hidden = Boolean(mensaje);
}

function mostrarCategorias(panel, categorias, colores, mensajeVacio) {
    const ordenadas = categorias.filter(({ total }) => total > 0).sort((a, b) => b.total - a.total);
    if (!ordenadas.length) {
        mostrarEstadoCategoria(panel, mensajeVacio);
        return;
    }

    const total = ordenadas.reduce((suma, categoria) => suma + categoria.total, 0);
    const segmentos = [];
    const filas = [];
    let acumulado = 0;

    ordenadas.forEach((categoria, indice) => {
        const color = colores[indice % colores.length];
        const inicio = acumulado;
        acumulado += categoria.total;
        const fin = indice === ordenadas.length - 1 ? 100 : acumulado / total * 100;
        segmentos.push(`${color} ${inicio / total * 100}% ${fin}%`);

        const fila = document.createElement("li");
        const punto = elemento("span", "categoria-punto");
        punto.style.backgroundColor = color;
        punto.setAttribute("aria-hidden", "true");
        fila.append(
            punto,
            elemento("span", "categoria-nombre", categoria.nombreCategoria),
            elemento("span", "categoria-monto", moneda.format(categoria.total))
        );
        filas.push(fila);
    });

    panel.querySelector(".categoria-dona").style.backgroundImage = `conic-gradient(${segmentos.join(", ")})`;
    panel.querySelector(".categoria-lista").replaceChildren(...filas);
    mostrarEstadoCategoria(panel, "");
}

function mostrarComparacion(ingresos, gastos) {
    const maximo = Math.max(ingresos, gastos);
    document.getElementById("total-ingresos").textContent = moneda.format(ingresos);
    document.getElementById("total-gastos").textContent = moneda.format(gastos);
    estadoResumen.textContent = maximo > 0 ? "" : "No hay movimientos en este periodo.";
    estadoResumen.hidden = maximo > 0;
    comparacion.hidden = maximo === 0;

    if (maximo === 0) return;
    document.getElementById("comparacion-ingresos-monto").textContent = moneda.format(ingresos);
    document.getElementById("comparacion-gastos-monto").textContent = moneda.format(gastos);
    document.getElementById("comparacion-ingresos-barra").style.width = `${ingresos / maximo * 100}%`;
    document.getElementById("comparacion-gastos-barra").style.width = `${gastos / maximo * 100}%`;
}

async function cargarResumen() {
    solicitudResumen?.abort();
    solicitudResumen = new AbortController();
    const { signal } = solicitudResumen;

    document.getElementById("total-ingresos").textContent = "—";
    document.getElementById("total-gastos").textContent = "—";
    resumen.setAttribute("aria-busy", "true");
    comparacion.hidden = true;
    estadoResumen.textContent = "Cargando resumen…";
    estadoResumen.hidden = false;
    mostrarEstadoCategoria(panelGastos, "Cargando categorías…");
    mostrarEstadoCategoria(panelIngresos, "Cargando categorías…");

    try {
        const { inicio, fin } = obtenerRango(filtro.value);
        const consulta = new URLSearchParams({ inicio: fechaParaApi(inicio), fin: fechaParaApi(fin) });
        document.getElementById("periodo-actual").textContent = fechaLarga.formatRange
            ? fechaLarga.formatRange(inicio, fin)
            : `${fechaLarga.format(inicio)} – ${fechaLarga.format(fin)}`;

        const { exito, datos } = await consultarDashboard(`Calculos/ObtenerResumen?${consulta}`, signal);
        if (signal.aborted) return;
        if (!exito || !datos) throw new Error("Resumen inválido");

        mostrarComparacion(datos.totalIngresos, datos.totalGastos);
        mostrarCategorias(panelGastos, datos.gastosPorCategoria ?? [], coloresGastos, "No hay gastos en este periodo.");
        mostrarCategorias(panelIngresos, datos.ingresosPorCategoria ?? [], coloresIngresos, "No hay ingresos en este periodo.");
    } catch (error) {
        if (signal.aborted) return;
        comparacion.hidden = true;
        estadoResumen.hidden = false;
        estadoResumen.textContent = "No se pudo cargar el resumen.";
        mostrarEstadoCategoria(panelGastos, "Los gastos no están disponibles.");
        mostrarEstadoCategoria(panelIngresos, "Los ingresos no están disponibles.");
        console.error("Error al cargar el resumen:", error);
    } finally {
        if (!signal.aborted) resumen.setAttribute("aria-busy", "false");
    }
}

async function cargarSaldoActual() {
    try {
        const { exito, datos } = await consultarDashboard("Calculos/ObtenerTotalesGenerales");
        if (!exito || !datos) throw new Error("Saldo inválido");
        const saldo = datos.totalIngresos - datos.totalGastos;
        document.getElementById("saldo-actual").textContent = moneda.format(saldo);
    } catch (error) {
        document.getElementById("saldo-estado").textContent = "Saldo no disponible";
        console.error("Error al cargar el saldo:", error);
    }
}

function crearTransaccion(transaccion) {
    const ingreso = transaccion.tipoCategoria === "Ingreso";
    const fila = elemento("li", ingreso ? "transaccion-ingreso" : "transaccion-gasto");
    const icono = elemento("span", "transaccion-icono", ingreso ? "↗" : "↘");
    icono.setAttribute("aria-hidden", "true");

    const texto = elemento("div", "transaccion-texto");
    const fecha = new Date(transaccion.fechaTransac);
    const detalle = [transaccion.nombreCateg];
    if (Number.isFinite(fecha.getTime())) detalle.push(fechaBreve.format(fecha));
    texto.append(
        elemento("strong", "transaccion-descripcion", transaccion.descripcionTransac || transaccion.nombreCateg),
        elemento("span", "transaccion-detalle", detalle.filter(Boolean).join(" · "))
    );

    const signo = ingreso ? "+" : "−";
    const importe = elemento("strong", "transaccion-monto", `${signo}${moneda.format(transaccion.montoTransac)}`);
    fila.append(icono, texto, importe);
    return fila;
}

async function cargarUltimasTransacciones() {
    const estado = document.getElementById("transacciones-estado");
    const lista = document.querySelector(".transacciones-lista");

    try {
        const { transacciones } = await consultarDashboard("Transaccion/MisTransacciones");
        const ultimas = (transacciones ?? []).slice(0, 6);
        if (!ultimas.length) {
            estado.textContent = "Aún no tienes transacciones registradas.";
            return;
        }

        lista.replaceChildren(...ultimas.map(crearTransaccion));
        lista.hidden = false;
        estado.hidden = true;
    } catch (error) {
        estado.textContent = "No se pudieron cargar las transacciones.";
        console.error("Error al cargar las transacciones:", error);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    if (!token) {
        cerrarSesion();
        return;
    }

    filtro.addEventListener("change", cargarResumen);
    cargarResumen();
    cargarSaldoActual();
    cargarUltimasTransacciones();
});
