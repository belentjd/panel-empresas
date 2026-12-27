# Panel de empresas de la bolsa española

Una página pensada para el móvil que ayuda a responder una pregunta: **¿merece la pena mirar esta empresa con más calma?** Reúne en un solo sitio el PER, la cotización, los dividendos, las noticias y la comparación con su sector.

![Tres pantallas: buscador, datos de una empresa y comparación con su sector](docs/pantallas.png)

*Las cifras de la imagen son inventadas.*

## Qué muestra

Incluye 65 empresas: las 35 del IBEX 35 y otras 30 de la bolsa española, marcadas como **No IBEX**.

| Apartado | Contenido |
|---|---|
| **Datos** | PER comparado con el del sector, gráfica de 1 mes a 10 años, dividendos por año y enlace al foro |
| **Noticias** | Los titulares más recientes que nombran a la empresa |
| **Sector** | PER, dividendo y evolución de cada empresa del sector, con una gráfica que las iguala a 100 |

> **¿Qué es el PER?** El precio de la acción dividido entre el beneficio por acción. Un PER de 10 significa que se pagan 10 € por cada euro de beneficio anual. Solo tiene sentido compararlo entre empresas parecidas, y por eso aparece siempre junto al de su sector.

## Cómo funciona

```mermaid
flowchart LR
    A[Yahoo Finance<br>Google News] -->|una vez al día| B[Programa en Python]
    B --> C[Cálculos y<br>comprobaciones]
    C --> D[Compresión<br>y cifrado]
    D --> E[GitHub Pages]
    E -->|contraseña| F[Móvil]
```

1. De lunes a viernes, tras el cierre de la bolsa, un programa descarga los datos.
2. Descarta los que no son creíbles y calcula las comparaciones.
3. Cifra el resultado y lo publica aquí.
4. El navegador lo descifra en el propio móvil con la contraseña.

No hay servidor ni base de datos en internet: solo archivos estáticos.

## Por qué pide contraseña

Es un panel de uso personal. Los archivos de `data/` están cifrados con AES-256-GCM, con una clave derivada de la contraseña mediante PBKDF2 (600.000 iteraciones). La contraseña no está en este repositorio.

## Detalles cuidados

- **Un dato malo no sustituye a uno bueno.** Si la descarga llega incompleta, se conserva la anterior con su fecha.
- **Avisa de lo dudoso:** datos antiguos, dividendos extraordinarios, históricos poco fiables o empresas en pérdidas.
- **Se compara con la mediana del sector,** para que un caso extremo no distorsione el resultado.
- **Modo claro y oscuro,** y gráficas que se leen tocando con el dedo.

## Tecnología

Python, SQLite, HTML, CSS y JavaScript sin librerías externas en la página.

Este repositorio contiene la página publicada, que se reemplaza entera en cada actualización. El programa que descarga y prepara los datos no está incluido.

## Aviso

Los datos proceden de fuentes no oficiales y pueden contener errores. Esta página no es una recomendación de compra ni de venta.
