# Roadmap — Resource Monitor

> Próximos pasos para profesionalizar la aplicación. Priorizado por impacto al usuario.

---

## Fase 1 — Empaquetado y distribución

- [ ] **electron-builder** — generar instalador NSIS para Windows
- [ ] **Auto-updates** — actualizaciones automáticas vía GitHub Releases
- [ ] **Code signing** — firmar el ejecutable (evita warnings de Windows SmartScreen)
- [ ] **Iconos** — icono de app (.ico) para instalador y taskbar

---

## Fase 2 — Funcionalidades clave

- [ ] **Widget arrastrable** — el mini widget está fijo en esquina, permitir drag
- [ ] **Persistencia de posición** — recordar última posición del widget entre sesiones
- [ ] **Alertas por umbral** — notificación cuando CPU/RAM supera X%
- [ ] **Monitoreo de procesos** — qué procesos consumen más CPU/RAM
- [ ] **Panel de configuración** — sampling rate, umbrales de alerta, start on boot
- [ ] **Exportar datos** — CSV/JSON del histórico de métricas
- [ ] **Histórico visual** — gráficas con rangos de tiempo (última hora, día, semana)

---

## Fase 3 — Estabilidad y rendimiento

- [ ] **Sandbox: true** — actualmente `sandbox: false`, habilitarlo requiere refactor del preload
- [ ] **Content Security Policy** — headers de seguridad
- [ ] **Error boundaries** — React no debe crashear si un componente falla
- [ ] **Sistema de logging** — reemplazar `console.log` con logger a archivo
- [ ] **Memory leak audit** — verificar que el buffer circular y los event listeners no filtren
- [ ] **Graceful recovery** — si el sampler falla, reintentar automáticamente

---

## Fase 4 — Calidad de código

- [ ] **ESLint + Prettier** — linting y formateo automático
- [ ] **Tests unitarios** — sampler, validación, DB writer
- [ ] **Tests E2E** — Playwright para flujos de Electron
- [ ] **CI/CD** — GitHub Actions que corra tests + build en cada push

---

## Orden recomendado

1. **Fase 2** primero — Widget arrastrable, alertas y panel de config son lo que más impacto tiene para el usuario
2. **Fase 1** después — Empaquetar para poder distribuir
3. **Fase 3 y 4** gradualmente — Infraestructura y calidad de código

---

*Última actualización: 2026-03-31*
