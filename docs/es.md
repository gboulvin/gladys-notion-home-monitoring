# Notion Home Monitoring

Sensores Notion: apertura, fugas, humo y temperatura. La integración lee su cuenta Notion en la nube (no existe una API local).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Notion Home Monitoring** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración**, introduzca el **correo** y la **contraseña** de su cuenta Notion y guarde. **Probar la conexión** los comprueba. El intervalo de actualización (mínimo 60 s, 300 s por defecto) fija la frecuencia con la que se lee la nube de Notion. Sus credenciales solo se envían a la nube de Notion.

## Uso

Abra la pestaña **Descubrimiento**: cada sensor Notion se convierte en un dispositivo, con una función por medida: **fuga** (1 = agua detectada), **abierto** (1 = abierto) para puertas, ventanas, garajes y cajas fuertes, **humo** (1 = alarma) y **temperatura** (°C). Los sensores son de solo lectura.

## Escenas y paneles

- **Disparadores**: _Fuga detectada_, _Alarma de humo_ y _Puerta o ventana cambiada_ (filtro por sensor y abierto/cerrado). Variables: `name`, `state`. Un evento por cambio, nunca en la primera lectura.
- **Acción**: _Actualizar los sensores_ lee la nube de Notion al instante (salidas: sensores encontrados, alertas de fuga y humo).
- **Widget** _Vigilancia Notion_: conexión, número de sensores, contadores de fuga, humo y abiertos, temperaturas en directo y un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-notion-home-monitoring/issues).
