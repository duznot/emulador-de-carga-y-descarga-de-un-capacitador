# Emulador de Laboratorio RC — Carga y Descarga de un Condensador

Aplicación web interactiva de laboratorio virtual y osciloscopio digital para el estudio experimental y matemático de los **procesos de carga y descarga en un circuito RC**, diseñada con la identidad visual institucional de la **Universidad de Pamplona (Norte de Santander, Colombia)**.

---

## Descripción General

Este emulador reproduce fielmente la práctica de laboratorio de electromagnetismo sobre circuitos **Resistencia–Condensador (RC)** en corriente continua. Permite manipular en tiempo real los parámetros del circuito, conmutar entre carga, circuito abierto y descarga en cualquier instante intermedio sin errores de cálculo, visualizar las curvas características en un osciloscopio de tres canales, registrar automáticamente los datos experimentales cada `20 s` y exportar los resultados directamente a **Microsoft Excel (`.xlsx`)** o **CSV (`;`)**.

### Demo en línea

La aplicación está desplegada y disponible en: **[Emulador de carga y descarga de un condensador](https://emulador-de-carga-y-descarga-de-un.vercel.app/)**.

### Capturas de la aplicación

Vista del circuito interactivo y sus controles durante una simulación:

![Circuito RC interactivo y panel de control](public/Captura%20grafica.png)

Vista del osciloscopio, las tablas de datos experimentales y el análisis teórico:

![Gráficas, registro experimental y análisis teórico](public/tablas%20y%20datos.png)

---

## ¿Cómo funciona y para qué sirve cada módulo?

### 1. Circuito Esquemático Interactivo (`src/components/circuitSvg.js`)
Dibuja el circuito RC en formato vectorial (**SVG dinámico**) y actualiza sus componentes en tiempo real:
- **Fuente de alimentación ($\varepsilon$ / $V$)**: muestra la polaridad ($+$ y $-$) y el voltaje configurado.
- **Conmutador de 3 posiciones ($S$)**: puedes hacer clic directamente sobre los terminales del esquema o sobre los botones inferiores:
  - **Posición `a` (Carga)**: conecta la fuente al lazo $RC$ e inicia el proceso de carga del condensador.
  - **Posición `N` (Abierto / Neutro)**: abre el circuito, detiene el flujo de corriente ($i = 0$, $V_R = 0$), pausa el cronómetro de fase y conserva la carga actual almacenada en el capacitor.
  - **Posición `b` (Descarga)**: desconecta la fuente ($V = 0$) y cierra el lazo entre $R$ y $C$ para descargar el condensador.
- **Partículas de corriente animadas**: representan el flujo de corriente convencional $i(t)$ en **sentido horario** durante la carga ($i > 0$) y **sentido antihorario** durante la descarga ($i < 0$), con velocidad proporcional a la magnitud relativa de la corriente.
- **Condensador ($C$) con indicador de carga**: las placas muestran signos $+ / -$ y un relleno dieléctrico proporcional al porcentaje de carga almacenada.
- **Voltímetros digitales en paralelo ($V_R$ y $V_C$)**: muestran en vivo la caída de potencial en la resistencia y en el condensador.

### 2. Panel de Control y Escalas de Medición (`src/main.js`)
Permite modificar los parámetros del experimento en cualquier momento mediante deslizadores o entrada numérica directa:
- **Voltaje de la fuente ($V$)**: ajustable entre `1 V` y `50 V` (por defecto `10 V`).
- **Resistencia ($R$) con selector de unidades**:
  - `Ω` (Ohmios): `1` – `1000 Ω`
  - `kΩ` (Kilohmios, por defecto): `1` – `1000 kΩ` (valor inicial `200 kΩ`)
  - `MΩ` (Megaohmios): `0.1` – `100 MΩ`
- **Capacitancia ($C$) con selector de unidades**:
  - `pF` (Picofaradios): `1` – `1000 pF`
  - `nF` (Nanofaradios): `1` – `1000 nF`
  - `µF` (Microfaradios, por defecto): `1` – `10000 µF` (valor inicial `2000 µF`)
  - `mF` (Milifaradios): `0.1` – `1000 mF`
  - `F` (Faradios): `0.01` – `10 F`
  > Al cambiar de unidad en $R$ o $C$, el valor físico se convierte automáticamente a la nueva escala.
- **Velocidad de simulación**: selector entre `1×` (tiempo real), `5×`, `10×`, `20×` y `50×`.
- **Acciones rápidas**:
  - **`Guía Lab (τ=400s)`**: restaura los valores base de laboratorio ($V = 10\text{ V}$, $R = 200\text{ k}\Omega$, $C = 2000\text{ }\mu\text{F} \implies \tau = 400\text{ s}$).
  - **`Reiniciar / Vaciar (0 V)`**: descarga el capacitor a `0 V`, reinicia el cronómetro, las gráficas y las tablas.
  - **`Cargar al 100% ya`**: carga instantáneamente el condensador hasta $V_C = V$ para iniciar pruebas directas de descarga.

### 3. Motor Físico y Modelo Matemático Exacto (`src/physics/rcEngine.js`)
Resuelve la evolución temporal mediante **integración analítica exponencial exacta** por pasos $\Delta t$, tomando la carga actual $q(t)$ como condición inicial $q_0$ en cada cambio de conmutador o de parámetros:

- **Constante de tiempo y tiempo al 99%**:
  $$\tau = R \cdot C \qquad t_{99\%} = -\ln(0.01)\,RC \approx 4.605 \cdot RC$$
- **Durante la Carga (Posición `a`)**:
  $$q(t + \Delta t) = q_f + (q(t) - q_f)e^{-\Delta t/\tau}, \quad q_f = C \cdot V$$
  $$V_C(t) = \frac{q(t)}{C}, \qquad V_R(t) = V - V_C(t) = i(t)\,R, \qquad i(t) = \frac{V - V_C(t)}{R}$$
- **Durante la Descarga (Posición `b`, $V = 0$)**:
  $$q(t + \Delta t) = q(t)\,e^{-\Delta t/\tau}, \qquad V_C(t) = \frac{q(t)}{C}$$
  $$i(t) = -\frac{V_C(t)}{R}, \qquad V_R(t) = i(t)\,R = -V_C(t)$$

Además, subdivide internamente $\Delta t$ en los múltiplos exactos de `20 s` para que cada fila registrada en las tablas corresponda exactamente a `0 s, 20 s, 40 s, 1', 1' 20'', ...` sin desfase incluso a velocidad `50×`.

### 4. Osciloscopio / Gráficas en Tiempo Real (`src/components/chartsPanel.js`)
Construido con **Chart.js**, traza tres señales sincronizadas con autoescala de unidades y líneas verticales punteadas en **$\tau$** y **$5\tau$**:
1. **Voltajes $V_C(t)$ y $V_R(t)$ vs. Tiempo**: permite verificar visualmente la Ley de Mallas de Kirchhoff ($V = V_R + V_C$ en carga y $V_R = -V_C$ en descarga).
2. **Carga eléctrica $q(t)$ vs. Tiempo**: autoescalada entre `pC`, `nC`, `µC`, `mC` y `C`.
3. **Corriente eléctrica $i(t)$ vs. Tiempo**: autoescalada entre `nA`, `µA`, `mA` y `A`, diferenciando claramente los valores positivos en carga (verde) y negativos en descarga (rojo).
- Incluye los botones **`Vista Completa 5τ`** (expande la escala horizontal hasta $5\tau$) y **`Limpiar Gráficas`**.

### 5. Registro Experimental y Exportación a Excel (`src/components/dataTables.js` y `src/utils/excelExport.js`)
Registra automáticamente una fila cada `20 s` de tiempo simulado en dos pestañas:
- **Tabla 1: Proceso de Carga (`a`)**
- **Tabla 2: Proceso de Descarga (`b`)**

Cada fila guarda: `#`, `Cronómetro`, `t (s)`, `Vr (V)`, `Vc (V)`, `i = Vr/R (mA)` y `q = C·Vc (mC)`, resaltando la fila más cercana a $\tau = RC$.

Opciones de exportación:
- **`Exportar Excel (.xlsx)`**: genera un archivo nativo de Microsoft Excel mediante `write-excel-file` con **3 hojas estructuradas** y estilizadas:
  1. `Resumen Carga y Descarga` (parámetros del circuito + Tabla 1 y Tabla 2 lado a lado).
  2. `Tabla 1 - Carga` (con columnas adicionales `% de Carga` y `Suma Vr + Vc`).
  3. `Tabla 2 - Descarga` (con columnas adicionales `% de Carga` y `Suma Vr + Vc`).
- **`CSV (;)`**: exportación alternativa compatible con Excel en español usando directiva `sep=;` y codificación UTF-8 con BOM.

### 6. Panel Didáctico de Fórmulas y Teoría (`src/components/theoryPanel.js`)
Renderiza con **KaTeX** todas las ecuaciones del circuito RC junto a indicadores calculados en vivo: $\tau$, $5\tau$, $q_f$, $i_0$, $t_{99\%}$ (y tiempo restante durante la carga), barra de progreso porcentual con hitos en **37%**, **63%** y **99%**, y verificación instantánea de $V_R + V_C$.

---

## Estructura del Proyecto

```text
./
├── index.html                      # Documento HTML principal e ícono institucional
├── package.json                    # Dependencias y scripts de Vite
├── vite.config.js                  # Configuración de Vite (con DevTools deshabilitado)
├── public/                         # Logos oficiales de la Universidad de Pamplona (.png)
│   ├── escudounipamplona.png
│   ├── logo_66_up.png
│   ├── 66_png.png
│   ├── logo_acreditacion_png.png
│   └── logo-equaa.png
└── src/
    ├── main.js                     # Inicialización de la app, controles y bucle 60 FPS
    ├── style.css                   # Tema institucional Unipamplona y diseño responsivo
    ├── physics/
    │   └── rcEngine.js             # Motor físico exacto, unidades y cronómetro cada 20 s
    ├── components/
    │   ├── circuitSvg.js           # Esquema SVG interactivo y partículas animadas
    │   ├── chartsPanel.js          # Gráficas en tiempo real con marcadores τ y 5τ
    │   ├── dataTables.js           # Tablas 1 y 2 en pantalla
    │   └── theoryPanel.js          # Ecuaciones KaTeX y métricas en vivo
    └── utils/
        └── excelExport.js          # Exportador nativo a Excel (.xlsx) y CSV (;)
```

---

## Instalación y Ejecución Local

### Requisitos previos
- [Node.js](https://nodejs.org/) **v20.19 o superior** (o **v22.12 o superior**) y `npm`.
- [Git](https://git-scm.com/) (si deseas clonar el repositorio).

### Pasos de instalación

1. **Clonar el repositorio** (o descargar la carpeta del proyecto):
   ```bash
   git clone https://github.com/duznot/emulador-de-carga-y-descarga-de-un-capacitador.git
   cd emulador-de-carga-y-descarga-de-un-capacitador
   ```

2. **Instalar las dependencias**:
   ```bash
   npm install
   ```

3. **Ejecutar el servidor de desarrollo**:
   ```bash
   npm run dev
   ```
   Abre en tu navegador la URL local que muestra Vite (por defecto `http://localhost:5173/`).

### Otros comandos útiles
- **Compilar versión de producción** (genera la carpeta `dist/`):
  ```bash
  npm run build
  ```
- **Previsualizar la compilación de producción**:
  ```bash
  npm run preview
  ```

## Despliegue

### Vercel

Importa este repositorio en Vercel y deja la configuración de compilación en sus valores predeterminados para Vite. El archivo `vercel.json` establece el comando `npm run build` y el directorio de salida `dist/`. La base de rutas para Vercel es `/`, por lo que la aplicación y sus recursos se sirven desde el dominio asignado al proyecto.

### GitHub Pages

El workflow `.github/workflows/deploy-pages.yml` compila la aplicación y publica `dist/` cada vez que se actualiza la rama `main`. En **Settings → Pages → Build and deployment**, selecciona **GitHub Actions** como fuente. La configuración de Vite usa la ruta base `/emulador-de-carga-y-descarga-de-un-capacitador/` para este despliegue.

URL de GitHub Pages: [https://duznot.github.io/emulador-de-carga-y-descarga-de-un-capacitador/](https://duznot.github.io/emulador-de-carga-y-descarga-de-un-capacitador/).

---

## Guía Rápida de Uso en Práctica de Laboratorio

1. Verifica los parámetros iniciales en el panel derecho (por defecto `V = 10 V`, `R = 200 kΩ`, `C = 2000 µF` para obtener `τ = 400 s`) o selecciona tus propias escalas.
2. Elige una velocidad de simulación (por ejemplo `20×` o `50×` para acelerar la toma de datos).
3. Cambia el conmutador a **Posición `a` · CARGA** (haciendo clic en el esquema o en el botón). El sistema registrará automáticamente la **Tabla 1** cada `20 s`.
4. Cuando finalices la carga (o usando **`Cargar al 100% ya`**), cambia el conmutador a **Posición `b` · DESCARGA** para registrar automáticamente la **Tabla 2** cada `20 s`.
5. Haz clic en **`Exportar Excel (.xlsx)`** para descargar el libro de trabajo completo listo para tu informe.

---

## Créditos y Reconocimientos

- **Autores y Desarrolladores**:
  - **Brayan Alexander Torrado Chacón**
  - **Leyder Liñán Chávez**
- **Asesoría Académica y Dirección**:
  - **PhD. Francisco Gamboa Ortega**
- **Institución**:
  - **Universidad de Pamplona — Pamplona, Norte de Santander, Colombia**
