# PLAN-0001 — Rediseño de la interfaz de aventura

## Alcance y referencias

Plan para aplicar la organización y la estética general de la captura de Heroes III a la implementación actual de Heroes of Emojii, sin reemplazar el mapa interactivo, modificar sus coordenadas ni cambiar las reglas. Este documento no implementa cambios.

La única imagen adjunta es la referencia de Heroes III. No se recibió una captura de la interfaz actual de Heroes of Emojii; el diagnóstico de esta se basa en los archivos presentes en el directorio de trabajo. La segunda captura puede incorporarse como referencia visual si está disponible.

Usar recursos gráficos propios, libres o generados mediante CSS; no copiar imágenes, marcos, iconos ni otros recursos del juego de referencia.

## Diagnóstico de la implementación

- [index.html](../index.html) aloja `board-component` en un contenedor de `40em × 40em`; también contiene un `#board` vacío y estilos globales. La entrada carga `dist/main.js`.
- [main.ts](../src/main.ts) registra un único `GameController` y los componentes personalizados del tablero y el héroe. [GameComponent.ts](../src/components/GameComponent.ts) registra cada componente, encamina los clics al controlador y lo desregistra al desconectarse.
- [Board.component.ts](../src/components/Board/Board.component.ts) crea un tablero de 20 × 20 casillas de 38 px, lo renderiza con CSS Grid y usa posiciones absolutas para héroe, castillo y flechas. El lienzo lógico mide 760 × 760 px. El contenedor `#board-wrapper` tiene scroll; [Board.drag-scroll.ts](../src/components/Board/Board.drag-scroll.ts) añade arrastre con ratón y tacto.
- Datos iniciales reales: árboles en `(0,0)` y `(1,0)`; castillo agrupado de `(5,5)` a `(8,8)`; agua en `(10,10)`, `(10,11)`, `(11,10)` y `(11,11)`; héroe `Caballero` 🤺 en `(7,9)`, con 12 puntos de movimiento. La captura descrita en la solicitud menciona 🧙, pero el código actual usa 🤺; conservar el dato real.
- Las casillas se representan mediante [tile.model.ts](../src/models/tile.model.ts). La transitabilidad real exige que no haya emoji y que el tipo sea transitable; el agua no lo es. [board.model.ts](../src/models/board.model.ts) calcula rutas A* en ocho direcciones y restringe las diagonales entre obstáculos. No cambiar esas reglas ni inferirlas de los colores.
- [GameController.ts](../src/controllers/GameController.ts) mantiene el héroe seleccionado y los estados. Un clic en el héroe lo selecciona; un clic en un destino calcula la ruta y comienza inmediatamente la animación. Durante ella bloquea clics; al terminar limpia la ruta y la selección. Los puntos de movimiento existen en [hero.model.ts](../src/models/hero.model.ts), pero el flujo actual no los consume ni los usa para limitar rutas.
- El castillo es un grupo de casillas con un borde punteado permanente, no una selección de castillo. Sin héroe seleccionado, hacer clic en él no lo selecciona; con héroe seleccionado, se trata como destino del tablero. No existe una lista de castillos, un modelo de castillo ni acciones asociadas.
- `#board-version`, `#game-state` y `#path-info` están debajo del mapa. Algunos mensajes son transitorios: `showNoPath` y el mensaje de llegada pueden ser sobrescritos inmediatamente por `updateGameState` al difundirse el estado. No asumir que hoy persisten.
- Existen emojis de recursos y unidades en [emojis.model.ts](../src/models/emojis.model.ts), pero no se identificaron inventarios, cantidades, ejército ni estadísticas de combate conectados al juego. No mostrarlos como datos reales.
- [package.json](../package.json) incluye TypeScript y Jest; [jest.config.js](../jest.config.js) busca pruebas TypeScript en `src/**/__tests__`, pero no se encontraron pruebas allí. El entorno configurado de Jest es `node`, no un navegador.
- Hay modificaciones preexistentes en el tablero, el héroe, el controlador y el estado. Cualquier implementación posterior debe partir del contenido vigente y preservarlas, no restaurar esos archivos.

## Requisitos y límites

| ID | Requisito |
|---|---|
| REQ-01 | Mapa interactivo predominante, con terreno visualmente enriquecido y cuadrícula lógica sin líneas visibles. |
| REQ-02 | Preservar datos, coordenadas, transitabilidad, selección de héroe, cálculo de ruta y movimiento actuales. |
| REQ-03 | Mantener scroll propio y arrastre del mapa; añadir navegación funcional mediante minimapa. |
| REQ-04 | Panel derecho con minimapa, entidades, acciones reales e información del héroe. |
| REQ-05 | Barra inferior horizontal con mensajes, versión y estado; recursos solo si existen datos reales. |
| REQ-06 | Estética medieval original con emojis, marcos ornamentales y controles accesibles. |
| REQ-07 | Distribución adaptable, cercana a 83 % mapa y 17 % panel en pantallas amplias. |
| REQ-08 | Compilar al finalizar; el usuario revisará manualmente el resultado visual y funcional, sin pruebas adicionales por parte del asistente. |

## Decisiones de diseño

1. **Castillo:** permitir seleccionarlo visualmente desde su casilla en el panel y distinguir esa selección con un marco. Es un estado exclusivo de presentación, independiente de la selección del héroe: no la elimina ni la sustituye, no cambia el estado del controlador ni modifica el comportamiento de los clics sobre el mapa. No inventar una pantalla o acción de castillo.
2. **Acciones:** no hay comandos explícitos de finalizar turno, construir, atacar ni confirmar movimiento. Ofrecer únicamente selección del héroe y navegación/centrado, conectados al flujo real. La navegación del minimapa es la nueva interacción de interfaz solicitada, no una regla de juego. No crear botones decorativos que aparenten acciones disponibles.
3. **Datos del héroe:** mostrar nombre, emoji, coordenadas y puntos disponibles como dato del modelo, aclarando que el movimiento actual no los consume. No mostrar atributos de combate ni ejército.
4. **Recursos:** reservar un área adaptable de la barra y mostrar un estado neutral como «Sin recursos disponibles» o bien omitir el bloque; no usar los emojis del catálogo como evidencia de cantidades. Decidir la presentación exacta durante el diseño.
5. **Mensajes:** para conservar los mensajes de destino inaccesible y llegada en la barra habrá que separar mensaje contextual y texto derivado del estado. Es una mejora de presentación, no un cambio de reglas; definir cuándo se reemplaza cada mensaje y evitar que el broadcast lo borre inmediatamente.
6. **Referencia visual:** se propone una interpretación original de materiales, colores, proporciones y jerarquía, no una reproducción exacta de arte protegido. Las texturas no deben añadir obstáculos aparentes ni confundir agua con terreno transitable.
7. **Escala del mapa:** tomar 38 px por casilla como tamaño mínimo de referencia y ampliarlo uniformemente cuando el viewport sea mayor, de modo que el mapa cubra el área disponible sin estirarse de forma desigual. Conservar el scroll en cualquier eje desbordado. El tamaño visual debe ser una única medida compartida por casillas, héroe, castillo, flechas, selección y minimapa; las coordenadas y dimensiones lógicas permanecen intactas.

## Arquitectura prevista

- Mantener TypeScript, módulos ES y custom elements existentes; no incorporar un framework. Separar estilos de presentación en una hoja CSS propia enlazada desde [index.html](../index.html), manteniendo los estilos necesarios para geometría calculada.
- Componer un marco de aplicación con área principal y barra inferior. El panel lateral debe convivir con `board-component`, no estar dentro del área desplazable. Asegurar `min-width: 0`, `min-height: 0` y límites de overflow para que el scroll pertenezca al mapa y no al documento.
- Exponer a la interfaz, mediante una API tipada mínima y de solo lectura sobre el tablero y el controlador, dimensiones, casillas, grupos, héroe, selección, estado y mensaje. Mantener una única fuente de verdad; no reconstruir el mundo con coordenadas duplicadas en el minimapa ni guardar una copia mutable de la selección.
- Reutilizar la lógica de selección del controlador para el botón del héroe mediante un punto de entrada compartido con el clic del mapa. No depender de disparar clics DOM sintéticos ni crear un segundo `HeroComponent`, ya que su desconexión actualmente puede limpiar la selección.
- Emitir o propagar actualizaciones tipadas cuando cambien estado, posición, mensaje y viewport. El movimiento modifica la posición en cada paso sin emitir hoy un evento: actualizar el minimapa en cada paso de animación, sin modificar tiempos ni ruta. Gestionar listeners, observadores y reconexiones al desmontar.
- Calcular el tamaño visual de casilla a partir del viewport y las dimensiones reales del tablero; volver a calcularlo al redimensionar. Las conversiones entre mapa, scroll y minimapa deben usar esa misma geometría, sin transformar las coordenadas del modelo.
- Mantener el castillo agrupado y su marco actual distinguibles de cualquier nueva selección; los overlays decorativos y de ruta deben usar `pointer-events: none` cuando corresponda.
- Directrices aplicables: no se identificó una guía de migración de frameworks pertinente; se conservan las convenciones del proyecto y la configuración TypeScript estricta.

## Plan de ejecución

### Fase 1 — Contrato de vista

**P1.1 — Preservar el comportamiento actual** [REQ-02]

- [ ] T001 Usar el diagnóstico de este plan y el código vigente como referencia para preservar selección, ruta, movimiento, estado y arrastre; no ejecutar pruebas ni compilaciones durante esta fase.
- [ ] T002 En [Board.component.ts](../src/components/Board/Board.component.ts), [GameController.ts](../src/controllers/GameController.ts) y [GameComponent.ts](../src/components/GameComponent.ts), identificar el ciclo de vida y definir el mínimo contrato de lectura/notificación necesario para las fases siguientes, preservando las modificaciones existentes.

### Fase 2 — Estructura y mapa

**P2.1 — Marco adaptable** [REQ-01, REQ-05, REQ-07]

- [ ] T003 Reorganizar [index.html](../index.html) y crear una hoja de estilos de interfaz para un layout de mapa, panel derecho y barra inferior. Mantener la carga del módulo compilado y eliminar solo estilos o elementos que dejen de ser necesarios para esta pantalla.
- [ ] T004 Hacer que `#board-wrapper` ocupe el área disponible en [Board.component.ts](../src/components/Board/Board.component.ts), con su propio scroll en ambos ejes cuando el tablero exceda el viewport. En tamaños amplios orientar las columnas al 83/17; establecer límites razonables para el panel sin forzar esa proporción en pantallas pequeñas.
- [ ] T005 Definir comportamiento responsive: conservar las tres regiones y la interactividad; permitir scroll del panel lateral si la altura no alcanza y evitar que se superponga al mapa o la barra.

**P2.2 — Presentación del terreno y selección** [REQ-01, REQ-02, REQ-06]

- [ ] T006 En [Board.component.ts](../src/components/Board/Board.component.ts) y la hoja de estilos, sustituir el color plano por clases visuales según el tipo real de casilla. Usar variaciones deterministas basadas en coordenadas y texturas CSS propias; no modificar `tile.type`, emojis ni matriz transitable.
- [ ] T007 Mejorar agua, árboles y marcos de ruta/selección con contraste suficiente. Partir de 38 px por casilla y aplicar la escala uniforme definida en la decisión 7 a toda la geometría; no desplazar ni añadir elementos de juego.
- [ ] T008 Conservar el scroll y el arrastre de [Board.drag-scroll.ts](../src/components/Board/Board.drag-scroll.ts), sin alterar la selección ni el destino al adaptar la disposición.

### Fase 3 — Minimap y panel lateral

**P3.1 — Minimap sincronizado** [REQ-03, REQ-04, REQ-06]

- [ ] T009 Crear una vista de minimapa a partir de las dimensiones, tipos y posiciones reales expuestas por [Board.component.ts](../src/components/Board/Board.component.ts); mostrar el castillo agrupado y el héroe, sin duplicar la definición del mundo.
- [ ] T010 Calcular el rectángulo visible con el tamaño real del contenido y `scrollLeft`, `scrollTop`, `clientWidth` y `clientHeight` del wrapper. Recortarlo a los límites del mapa; actualizarlo al desplazar, redimensionar y cambiar el layout. Si el tablero completo cabe en un eje, representar ese eje completo.
- [ ] T011 Convertir el punto de clic del minimapa a coordenadas del contenido, centrar el viewport y limitar el scroll a sus extremos. Sincronizar la posición del héroe durante cada paso de movimiento. Limpiar los listeners y observadores al desconectar; soportar uso con teclado y nombres accesibles.

**P3.2 — Entidades y acciones** [REQ-02, REQ-04, REQ-06]

- [ ] T012 Crear casillas medievales para el héroe y el castillo a partir de los datos existentes. El héroe debe seleccionarse mediante el mismo flujo que el clic sobre su emoji, reflejar el estado real y deshabilitar la interacción durante el movimiento.
- [ ] T013 Permitir la selección visual del castillo desde el panel, independiente de la selección del héroe y del estado de juego, según la decisión 1. No cambiar qué ocurre al hacer clic en su casilla del tablero.
- [ ] T014 Incorporar únicamente acciones reales de selección y navegación; usar botones semánticos, estados de foco, seleccionado y deshabilitado, y etiquetas/ayuda contextual. No presentar botones para sistemas inexistentes.

**P3.3 — Información del héroe** [REQ-04, REQ-05]

- [ ] T015 Mostrar emoji, nombre, posición y puntos del héroe seleccionado a partir de [hero.model.ts](../src/models/hero.model.ts) y [GameController.ts](../src/controllers/GameController.ts). Actualizar la posición durante la animación y limpiar la ficha cuando el controlador quite la selección; mostrar un estado vacío explícito.

### Fase 4 — Barra inferior y acabado

**P4.1 — Estado y mensajes** [REQ-05, REQ-06]

- [ ] T016 Reubicar la versión existente, el estado real y el mensaje contextual desde [Board.component.ts](../src/components/Board/Board.component.ts) a la barra común; evitar duplicados y conservar el valor de versión de la interfaz.
- [ ] T017 Separar mensajes de eventos y texto de estado para que una difusión de estado no borre inmediatamente «sin camino» o «llegó». Definir su reemplazo ante la siguiente interacción, sin alterar el flujo de selección o movimiento.
- [ ] T018 Resolver el espacio de recursos según la decisión 4, sin números ni recursos ficticios. Aplicar marcos, materiales, relieve, tipografía legible, foco visible y contraste a toda la interfaz.

### Fase 5 — Compilación y entrega

**P5.1 — Compilación final** [REQ-08]

- [ ] T019 Al terminar toda la implementación, ejecutar únicamente `npx tsc` e informar el resultado. `dist` es salida generada, no una fuente que editar a mano. No ejecutar pruebas, otras compilaciones ni verificaciones en navegador; la revisión visual y funcional queda a cargo del usuario.

## Trazabilidad

| Requisito | Fases | Evidencia esperada |
|---|---|---|
| REQ-01 | P2.1, P2.2 | Mapa con scroll, texturas y cuadrícula lógica intacta. |
| REQ-02 | P1.1, P2.2, P3.2 | Mismas coordenadas, transitabilidad, rutas y flujo de movimiento. |
| REQ-03 | P2.1, P2.2, P3.1 | Scroll y arrastre conservados; minimapa navegable y sincronizado. |
| REQ-04 | P3.1–P3.3 | Panel con datos reales y controles conectados. |
| REQ-05 | P2.1, P3.3, P4.1 | Barra con mensajes, versión y estado; sin recursos inventados. |
| REQ-06 | P2.2, P3.1, P3.2, P4.1 | Estética medieval original, emojis y controles accesibles. |
| REQ-07 | P2.1 | Distribución adaptable sin pérdida de acceso a regiones. |
| REQ-08 | P5.1 | Resultado de `npx tsc` informado; revisión manual a cargo del usuario. |

## Criterios de aceptación

1. El mapa es DOM interactivo, no una imagen; conserva exactamente los datos y reglas iniciales indicados arriba.
2. El panel y la barra no desplazan el scroll al documento ni bloquean el mapa; el minimapa representa el mundo real y centra correctamente la vista al navegar.
3. La selección por panel y mapa usa la misma selección; el recorrido, sus tiempos y el bloqueo durante movimiento siguen siendo los actuales.
4. No aparecen recursos, ejércitos, estadísticas ni acciones inexistentes. La selección visual del castillo es independiente del estado de juego y de la selección del héroe.
5. En escritorio la distribución recuerda a la referencia; en resoluciones menores todas las regiones y controles siguen accesibles.
6. Al terminar la implementación se informa el resultado de `npx tsc`; el usuario realiza la revisión visual y funcional manualmente.
