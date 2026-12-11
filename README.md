# LunaCare

Aplicación web para madres y padres: registra lactancia, biberones, alimentación, pañales y sueño del bebé, muestra reportes e incluye a **Luna**, una asistente de inteligencia artificial.

**[Ver la aplicación](https://luna-care-three.vercel.app)**

![Inicio de LunaCare](docs/screenshots/inicio.png)

| Reportes | Historial del día |
|---|---|
| ![Reportes](docs/screenshots/reportes.png) | ![Historial](docs/screenshots/historial.png) |

<p>
  <img src="docs/screenshots/inicio-movil.png" width="31%" alt="Inicio en el celular">
  <img src="docs/screenshots/sueno-movil.png" width="31%" alt="Registro de sueño en el celular">
</p>

*Capturas con datos de ejemplo.*

## Funcionalidades

- **Registro diario** de lactancia, biberones, sólidos, pañales y sueño, para uno o varios bebés.
- **Luna**, asistente de IA que responde con el contexto del bebé y puede guardar registros desde la conversación.
- **Reportes** por semana o mes de sueño, alimentación y pañales.
- **Historial** en línea de tiempo y notificaciones.
- **Aplicación instalable (PWA)** con modo claro y oscuro.

## Tecnologías

| Parte | Herramientas |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Motion |
| Backend | Supabase (PostgreSQL y Auth) y una función serverless en Vercel |
| Inteligencia artificial | Gemini 2.5 Flash con llamadas a funciones |
| Integración continua | GitHub Actions |

Las peticiones a Gemini pasan por [`api/chat.ts`](api/chat.ts) para que la clave no llegue al navegador.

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

## Cómo ejecutarlo

Necesitas Node.js 20 o superior, un proyecto de Supabase y una clave de Gemini.

```bash
git clone https://github.com/DaviiddG/LunaCare.git
cd LunaCare
npm install
cp .env.example .env.local   # completa tus claves
npm run dev
```

## Equipo

Proyecto desarrollado por un equipo de cuatro personas, liderado por Oscar David González Ibáñez ([@DaviiddG](https://github.com/DaviiddG)), a cargo del frontend y el backend.
