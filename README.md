# LunaCare

Diario de cuidados del bebé en español, construido con React, TypeScript y Vite.

**[Ver la aplicación](https://luna-care-three.vercel.app)**

## Abrir en este equipo

Con Node.js 22.20 o posterior, abre la carpeta del proyecto y ejecuta `npm ci` si es una instalación nueva. Con las dependencias instaladas, `npm start` abre [LunaCare](http://127.0.0.1:5173/) en el navegador. Mantén el proceso abierto. Usa siempre la misma dirección, puerto y perfil del navegador para acceder a los mismos datos locales.

## Elegir un modo

- **Abrir mi diario local** crea un diario en este navegador. Sincronización en la nube desactivada. En Ajustes puedes descargar los perfiles, fotos y registros como JSON. Guarda el archivo en un lugar privado. La aplicación aún no importa copias de respaldo.
- **Probar con datos de ejemplo** abre una familia ficticia. Ajustes permite restablecer la demo sin afectar al diario local.
- **Inicia sesión** utiliza el proyecto de Supabase configurado. El diario local y la demo se mantienen separados de la cuenta.

En los modos locales, cualquier persona con acceso al mismo perfil del navegador puede abrir el diario. Al borrar el almacenamiento del sitio se pierden esos registros. Los datos de la cuenta se gestionan en Supabase.

## Uso diario

Toca el nombre del bebé para cambiar de perfil. Puedes registrar sueño, lactancia, biberón, pañales y sólidos. En el registro manual del sueño selecciona la fecha de despertar. Si el inicio es posterior a la hora final, LunaCare usa la noche anterior. El resumen divide los intervalos por días locales y evita sumar dos veces los minutos coincidentes.

El historial muestra las cinco categorías del panel y permite filtrarlas. La cinta de 24 horas coloca cada sueño, comida y pañal en su momento del día. Reportes permite revisar semanas y meses anteriores. Los promedios cuentan solo días completos: excluyen el día en curso y el primero del diario.

En Luna, prueba «Resumen de hoy», «¿Cuándo fue la última toma?», «Resumen de la semana» o «Fórmula 90 ml». Cada propuesta requiere confirmación para guardarse. En la demo y el diario local, las preguntas abiertas se responden con ideas guardadas en la aplicación, sin usar Gemini. Las preguntas sobre síntomas o medicinas se responden siempre en el dispositivo y remiten al pediatra o a urgencias, salvo que hayas activado «Preguntar a Gemini».

En una cuenta, Luna distingue saludos y comandos de las preguntas generales. Si una pregunta necesita Gemini, el texto se conserva como borrador hasta pulsar «Enviar a Gemini». También puedes entrar con «Preguntar a Gemini». Ese modo se mantiene hasta volver a Bitácora o cerrar el chat. Cada consulta es independiente.

## Clima para el paseo

Elige una ciudad para consultar la temperatura, la probabilidad de precipitación y las seis horas siguientes. La demo empieza en Bogotá. En otros modos no se consulta el clima hasta elegir ciudad. El buscador envía el texto al servicio de geocodificación y el pronóstico utiliza las coordenadas de la ciudad. No se solicita ubicación precisa ni se adjuntan registros del bebé. Puedes quitar la ciudad desde el selector.

La API pública de [Open-Meteo](https://open-meteo.com/en/terms) admite uso gratuito no comercial sujeto a sus límites, sin clave. Revisa las condiciones antes de darle un uso comercial. Los datos de [Open-Meteo](https://open-meteo.com/) y [GeoNames](https://www.geonames.org/) se muestran bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), con temperaturas redondeadas y descripción en español.

## Servicios opcionales

La copia de código no contiene secretos. La demo, el diario local y el clima funcionan sin variables de entorno.

Para conectar otra instalación a una base ya configurada de LunaCare, toma como plantilla `.env.example` y usa un archivo `.env.local` excluido de Git. El cliente solo necesita `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Usa una clave pública con las políticas por usuario habilitadas. Este repositorio presupone las tablas y permisos de la instalación existente. Las nuevas fotos se reducen y guardan con el perfil. Las imágenes anteriores conservan sus URL.

El servidor lee `LUNACARE_GEMINI_KEY` desde `.env.local` en desarrollo y desde los secretos de Vercel en producción. Usa un proyecto de Google AI Studio de nivel gratuito sin facturación. Las claves anteriores `GEMINI_API_KEY` y `VITE_GEMINI_API_KEY` se ignoran. Al superar la cuota, la bitácora sigue disponible y el chat no intenta usar otro proyecto.

La función [`/api/chat`](api/chat.ts) verifica una sesión de Supabase y está disponible en desarrollo, en la vista previa local y en Vercel. Un alojamiento exclusivamente estático no sirve ese endpoint. En una cuenta, «Preguntar a Gemini» envía la pregunta, el adjunto opcional y preferencias de tono a Gemini 3.5 Flash-Lite. No adjunta automáticamente la bitácora ni el historial. Google puede revisar el contenido en el [nivel gratuito](https://ai.google.dev/gemini-api/terms). Usa preguntas generales y evita datos privados, datos de salud e imágenes de personas.

## Verificar

- `npm test` ejecuta las pruebas automáticas con Node.js.
- `npm run lint` revisa el código.
- `npm run build` comprueba TypeScript y genera la aplicación en `dist`.
- `npm run preview -- --host 127.0.0.1` sirve la compilación. Tras una primera carga completa, la versión compilada conserva los recursos para abrir el diario local sin red. El clima y las consultas remotas sí requieren conexión.

## Tecnologías

| Parte | Herramientas |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Motion |
| Backend | Supabase (PostgreSQL y Auth) y una función serverless en Vercel |
| Inteligencia artificial | Gemini 3.5 Flash-Lite para consultas generales y acciones locales en la bitácora |
| Integración continua | GitHub Actions |

## Estructura

```
api/              función serverless que habla con Gemini
src/
├── pages/        pantallas (inicio, sueño, biberón, pañales, reportes…)
├── components/   chat de Luna, perfiles y componentes de interfaz
├── contexts/     sesión y bebé seleccionado
└── lib/          acceso a datos, Gemini y utilidades
supabase/sql/     ajustes de la base de datos
```

## Capturas de la versión anterior

Las siguientes capturas usan datos de ejemplo.

![Inicio de LunaCare](docs/screenshots/inicio.png)

| Reportes | Historial del día |
|---|---|
| ![Reportes](docs/screenshots/reportes.png) | ![Historial](docs/screenshots/historial.png) |

<p>
  <img src="docs/screenshots/inicio-movil.png" width="31%" alt="Inicio en el celular">
  <img src="docs/screenshots/sueno-movil.png" width="31%" alt="Registro de sueño en el celular">
</p>

## Equipo

Proyecto desarrollado por un equipo de cuatro personas, liderado por Oscar David González Ibáñez ([@DaviiddG](https://github.com/DaviiddG)), a cargo del frontend y el backend.
