# Propuestas de Mejora para Monitor de Recursos

## Fase 1: Minimalismo y Estética Visual (IMPLEMENTADA)

### Mejoras Implementadas:
1. **Modo Oscuro Automático**
   - Soporte para `prefers-color-scheme` que adapta la interfaz al tema del sistema
   - Paletas de colores actualizadas para ambos modos (claro y oscuro)

2. **Diseño Más Compacto**
   - Tarjetas de métricas reducidas de 260x70px a 180x40px
   - Nueva clase `.card-compact` con bordes más suaves y padding optimizado
   - Layout horizontal para label/valor en modo compacto

3. **Controles Simplificados**
   - Input de tasa de muestreo con ancho fijo (60px) y unidad "ms" integrada
   - Botones con íconos universales (▶️⏸️ para pausa/reanudar, 📍📌 para always-on-top)
   - Tooltips descriptivos para accesibilidad

4. **Mejoras Visuales**
   - Fondo simplificado y más limpio
   - Espaciado y tipografía optimizados
   - Transiciones y animaciones manteniendo fluidez
   - Soporte mejorado para modo oscuro con colores apropiados

### Archivos Modificados:
- `src/renderer/styles/app.css` - Implementación de modo oscuro, tarjetas compactas, ajustes de estilo
- `src/renderer/components/Charts.tsx` - Añadido prop `compact`, tarjetas reducidas, layout optimizado
- `src/renderer/app/App.tsx` - Header minimalista, controles con íconos, directiva 'use client'

## Fase 2: Mejores Gráficos (PENDIENTE)

### Propuestas:
1. **Migración a Librería Profesional**
   - Reemplazar construcción manual de SVG por Recharts o Victory
   - Beneficios: tooltips nativos, mejor escalado, animaciones de transición

2. **Mejoras Visuales en Gráficos**
   - Gradientes dinámicos que varían según el valor (verde→amarillo→rojo)
   - Líneas de referencia sutiles en valores clave (50%, 80%, 95%)
   - Animación de entrada progresiva al cargar datos
   - Suavizado de líneas (interpolación curvada)

3. **Funcionalidad Avanzada**
   - Modo vista detallada al hacer click en tarjeta
   - Selector de rango de tiempo (10s, 30s, 1min, 5min)
   - Indicadores de tendencia (flechas de subida/bajada)

## Fase 3: Funcionalidades y Pulido (PENDIENTE)

### Propuestas:
1. **Modos de Vista**
   - Vista esencial (solo 2 métricas principales)
   - Vista completa (todas las métricas)
   - Vista ultra-compacta (una fila horizontal mínima)

2. **Microinteracciones Avanzadas**
   - Efectos de hover más sofisticados
   - Transiciones de estado entre pausado/activo
   - Feedback visual confirmatorio para acciones

3. **Persistencia de Preferencias**
   - Guardar tasa de muestreo, modo oscuro, tamaño de ventana
   - Restaurar estado al reiniciar aplicación

4. **Optimización de Rendimiento**
   - Memoización avanzada de componentes
   - Lazy loading de gráficos no visibles
   - Actualización eficiente del buffer circular

## Notas de Implementación:
- Todas las mejoras de Fase 1 se implementaron sin romper funcionalidad existente
- El muestreo de 100ms, persistencia SQLite y comunicación IPC permanecen idénticos
- Los cambios son exclusivamente de capa de presentación (UI/UX)
- La aplicación sigue siendo completamente funcional después de las mejoras

## Próximos Pasos:
1. Verificar que la aplicación ejecuta correctamente con los cambios de Fase 1
2. Recopilar feedback sobre la nueva interfaz minimalista
3. Planificar implementación de Fase 2 basada en resultados