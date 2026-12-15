# SynthDojo

Aplicación web para aprender síntesis sustractiva, entrenar el oído replicando tonos (comparador A/B con puntuación por parámetro) y consultar guías interactivas botón a botón de sintetizadores hardware reales.

## Módulos

- **Hoy**: racha diaria, experiencia (XP), reto de réplica recomendado y accesos rápidos.
- **Laboratorio**: sintetizador sustractivo polifónico en Web Audio API (2 osciladores + sub, filtro LP/HP/BP con envolvente, ADSR, LFO asignable, Drive, Delay), osciloscopio/espectro CRT en tiempo real, presets clásicos y teclado musical (ratón, táctil y QWERTY).
- **Replicar**: retos progresivos de *ear training* con comparador A/B (Objetivo vs. Tu Patch), pistas progresivas y desglose de precisión parámetro a parámetro.
- **Sintes reales**: banco interactivo cenital con fotografías reales y guía botón a botón de:
  - **Korg Volca Drum**
  - **Elektron Digitakt II (v2)**
  - **Behringer TD-3-AM (Acid Bass)**
- **Aprender**: guía práctica de fundamentos (Osciladores, Filtros, ADSR y LFO) con ejemplos cargables en el Laboratorio.
- **Progreso**: historial por ejercicio, precisión media e insignias (persistido en `localStorage`).

## Desarrollo local

```bash
npm install
npm run dev
```

## Build y despliegue con Docker

```bash
npm run build
docker compose up -d --build
```
