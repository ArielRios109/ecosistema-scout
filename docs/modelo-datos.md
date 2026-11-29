# Modelo de datos

Base de datos PostgreSQL 18 con **32 tablas del dominio**, agrupadas en 6 módulos (Base 5, Miembros 11, Inventario 5, Eventos 2, Financiamiento 7 y Portal 2), más las tablas de soporte de ASP.NET Identity y de Data Protection. Las tablas las crean las **migraciones de Entity Framework Core** (`backend/src/EcosistemaScout.Api/Datos/Migraciones`, 11 migraciones) al arrancar la API. `database/schema.sql` es el modelo de referencia original (28 tablas); los cambios están al final.

Convenciones:

- nombres en español y en `snake_case`;
- `id bigint` autoincremental como clave primaria;
- `created_at` / `updated_at` en UTC;
- montos en pesos chilenos como enteros;
- valores fijos validados con `CHECK` (rama, estado, tipo...);
- fechas de eventos en hora local del grupo (`timestamp without time zone`), porque así se planifican.

## Cómo ver el diagrama

- **GitHub o VS Code** muestran los diagramas Mermaid de este archivo. En VS Code, usa la vista previa de Markdown (`Ctrl+Shift+V`) con la extensión *Markdown Preview Mermaid Support*.
- **Diagrama completo con todas las columnas:** con Docker levantado, conéctate desde DBeaver o pgAdmin a `localhost:5433`, base de datos `ecosistema_scout` (los valores de desarrollo están en `docker-compose.yml`). Luego abre *ER Diagram* sobre el esquema `public`.

## Vista general

```mermaid
erDiagram
    usuarios ||--o{ usuario_rol : tiene
    roles ||--o{ usuario_rol : asigna
    unidades ||--o{ usuario_rol : "alcance (opcional)"
    usuarios ||--o{ bitacora : registra

    unidades ||--o{ patrullas : agrupa
    unidades ||--o{ beneficiarios : integra
    patrullas |o--o{ beneficiarios : "integra (opcional)"
    beneficiarios ||--o| fichas_medicas : tiene
    beneficiarios ||--o{ contactos_emergencia : tiene
    beneficiarios ||--o{ beneficiario_apoderado : ""
    apoderados ||--o{ beneficiario_apoderado : ""
    beneficiarios ||--o{ historial_beneficiario : registra
    voluntarios ||--o{ cargos_voluntario : ejerce
    tipos_cargo ||--o{ cargos_voluntario : "del catálogo"
    unidades |o--o{ cargos_voluntario : "en (opcional)"
    usuarios |o--o| apoderados : "cuenta del Portal"
    usuarios |o--o| voluntarios : "cuenta"

    categorias_bien ||--o{ bienes : clasifica
    voluntarios |o--o{ bienes : "responsable"
    bienes ||--o{ prestamos : presta
    bienes ||--o{ bajas_bien : "da de baja"
    bienes ||--o{ reservas_bien : reserva
    unidades |o--o{ bienes : "dueña (opcional)"

    eventos ||--o{ evento_unidad : participa
    unidades ||--o{ evento_unidad : ""
    voluntarios |o--o{ eventos : responsable

    items_presupuestarios ||--o{ movimientos : clasifica
    centros_costo ||--o{ movimientos : imputa
    unidades |o--o{ centros_costo : "de la unidad"
    items_presupuestarios ||--o{ conceptos_cobro : clasifica

    conceptos_cobro ||--o{ cargos : origina
    beneficiarios ||--o{ cargos : debe
    centros_costo ||--o{ cargos : imputa
    cargos ||--o{ abonos : "se paga con"
    movimientos ||--o{ abonos : genera
    apoderados ||--o{ pagos_informados : informa
    pagos_informados ||--o{ pago_informado_cargo : aplica
    cargos ||--o{ pago_informado_cargo : recibe
    movimientos |o--o| pagos_informados : "al aprobarse"
```

## Módulo Base

```mermaid
erDiagram
    usuarios {
        bigint id PK
        varchar nombre
        varchar email UK
        boolean activo
        boolean debe_cambiar_password
        timestamptz ultimo_acceso
    }
    roles {
        bigint id PK
        varchar nombre UK
        varchar descripcion
    }
    usuario_rol {
        bigint usuario_id PK,FK
        bigint rol_id PK,FK
        bigint unidad_id FK "opcional"
    }
    bitacora {
        bigint id PK
        bigint usuario_id FK
        varchar accion
        varchar entidad
        bigint entidad_id
        jsonb antes
        jsonb despues
        varchar ip
    }
    usuarios ||--o{ usuario_rol : ""
    roles ||--o{ usuario_rol : ""
    usuarios ||--o{ bitacora : ""
```

| Tabla | Para qué sirve |
|---|---|
| `configuracion_grupo` | Datos del grupo: nombre, número, distrito y zona, cuenta bancaria para las transferencias y logo |
| `usuarios` | Cuentas de acceso (ASP.NET Identity). `debe_cambiar_password` obliga a cambiar la contraseña temporal |
| `roles` | administrador, tesorería, dirigente, apoderado y revisor |
| `usuario_rol` | Roles de cada usuario (acumulables), con unidad opcional para limitar el alcance a futuro |
| `bitacora` | Auditoría automática: quién, cuándo, desde qué IP y el antes y después de cada cambio. Los datos de salud quedan como `"(dato protegido)"` |

## Módulo Gestión de Miembros

```mermaid
erDiagram
    unidades {
        bigint id PK
        varchar nombre
        varchar rama "golondrinas, lobatos, guias, scouts, pioneros o caminantes"
        boolean activa
    }
    patrullas {
        bigint id PK
        bigint unidad_id FK
        varchar nombre "único por unidad"
        boolean activa
    }
    beneficiarios {
        bigint id PK
        varchar rut UK
        varchar nombres
        varchar apellidos
        date fecha_nacimiento
        bigint unidad_id FK
        bigint patrulla_id FK
        date fecha_ingreso
        varchar estado "activo o retirado"
        date autorizacion_imagen_fecha
        date autorizacion_imagen_revocada_el
    }
    fichas_medicas {
        bigint id PK
        bigint beneficiario_id FK,UK
        text formulario "ficha AGSCH completa, JSON cifrado"
        text alergias "resumen cifrado"
        text enfermedades "resumen cifrado"
        text medicamentos "resumen cifrado"
        timestamptz consentimiento_el
        bigint consentimiento_por FK "SET NULL"
        timestamptz revisada_el
        bigint revisada_por FK "SET NULL"
        bigint actualizado_por FK "SET NULL"
    }
    contactos_emergencia {
        bigint id PK
        bigint beneficiario_id FK
        varchar nombre
        varchar telefono
    }
    apoderados {
        bigint id PK
        varchar rut UK
        varchar email
        bigint usuario_id FK,UK "cuenta del Portal"
    }
    beneficiario_apoderado {
        bigint beneficiario_id PK,FK
        bigint apoderado_id PK,FK
        varchar parentesco
        boolean es_principal
    }
    historial_beneficiario {
        bigint id PK
        bigint beneficiario_id FK
        varchar tipo "ingreso, cambio_unidad, cambio_patrulla, retiro o reingreso"
        bigint unidad_origen_id FK
        bigint unidad_destino_id FK
        date fecha
        bigint usuario_id FK
    }
    voluntarios {
        bigint id PK
        varchar rut UK
        bigint usuario_id FK,UK
        varchar categoria "categoría de miembro AGSCH"
        date certificado_inhabilidades_fecha
        date certificado_antecedentes_fecha
    }
    tipos_cargo {
        bigint id PK
        varchar codigo UK
        varchar nombre
        varchar alcance "grupo, unidad o libre"
        boolean es_dirigente
        boolean es_comite
        boolean ve_todo_el_grupo
    }
    cargos_voluntario {
        bigint id PK
        bigint voluntario_id FK
        bigint tipo_cargo_id FK
        bigint unidad_id FK "opcional"
        date fecha_inicio
        date fecha_termino "vacía = vigente"
        varchar designado_por
        varchar acta_referencia
    }
    unidades ||--o{ patrullas : ""
    unidades ||--o{ beneficiarios : ""
    patrullas |o--o{ beneficiarios : ""
    beneficiarios ||--o| fichas_medicas : ""
    beneficiarios ||--o{ contactos_emergencia : ""
    beneficiarios ||--o{ beneficiario_apoderado : ""
    apoderados ||--o{ beneficiario_apoderado : ""
    beneficiarios ||--o{ historial_beneficiario : ""
    voluntarios ||--o{ cargos_voluntario : ""
    tipos_cargo ||--o{ cargos_voluntario : ""
    unidades |o--o{ cargos_voluntario : ""
```

| Tabla | Para qué sirve |
|---|---|
| `unidades` | Unidades del grupo, una rama por unidad. No se eliminan si tienen beneficiarios: se desactivan |
| `patrullas` | Subgrupos de una unidad (colonia, seisena, patrulla, comunidad o equipo, según la rama). El nombre no se repite dentro de la unidad; el tamaño máximo por rama está en `configuracion_grupo` |
| `beneficiarios` | Niños, niñas y jóvenes. RUT único, guardado sin puntos (`12345678-5`). Nunca se borran: se retiran. Incluye la autorización de imagen y voz (rige 12 meses y se puede revocar) |
| `fichas_medicas` | Ficha Médica y de Necesidades Emocionales con el formato oficial de la AGSCH (15 bloques) en `formulario`, más un resumen por columna para emergencias; todo **cifrado** con ASP.NET Data Protection. Guarda el consentimiento del apoderado y quién la revisó |
| `contactos_emergencia` | Hasta 5 personas a quienes llamar por cada beneficiario |
| `apoderados` | Adultos responsables. `usuario_id` enlaza su cuenta del Portal de pagos |
| `beneficiario_apoderado` | Vínculo de muchos a muchos con parentesco y un único apoderado principal por beneficiario |
| `historial_beneficiario` | Registro automático de ingresos, cambios de unidad o patrulla, retiros y reingresos |
| `voluntarios` | Dirigentes y adultos colaboradores, con categoría de miembro y fechas de sus certificados (se piden cada semestre); pueden tener cuenta de usuario |
| `tipos_cargo` | Catálogo de cargos del PGS (RG, AG, Secretaría del Consejo, RU, AU, Comité...), con su alcance. Ids fijos |
| `cargos_voluntario` | Cargos del catálogo con período, unidad (si corresponde), quién lo designó y el acta. El alcance de cada persona se calcula con sus cargos vigentes; los terminados quedan como historial |

## Módulo Inventario

| Tabla | Para qué sirve |
|---|---|
| `categorias_bien` | Clasificación de los bienes (carpas, cocina, herramientas...) |
| `bienes` | Ítems (en la interfaz se llaman así) con los campos del formulario DAF-FOR-04: código, cantidad, origen, estado, ubicación, responsable, unidad dueña (vacía = del grupo) y foto. `tipo_recurso` (equipo, útil, consumible, contenedor, perecible) define si lleva `fecha_vencimiento` o `stock_minimo` |
| `prestamos` | Salidas y devoluciones, con destinatario, actividad y estado al volver |
| `reservas_bien` | Material apartado para una actividad en un rango de fechas; mientras está activa descuenta lo disponible |
| `bajas_bien` | Bajas con motivo (pérdida, deterioro, donación...) |

## Módulo Eventos

```mermaid
erDiagram
    eventos {
        bigint id PK
        varchar titulo
        varchar tipo "dia-actividades, salida, excursion, campamento o especial"
        timestamp inicio "hora local"
        timestamp fin "CHECK fin >= inicio"
        varchar lugar
        boolean de_todo_el_grupo
        bigint responsable_id FK "voluntario, SET NULL"
        varchar estado "preparacion, confirmado, realizado o cancelado"
        varchar descripcion
        bigint creado_por_id FK "usuario, SET NULL"
    }
    evento_unidad {
        bigint evento_id PK,FK
        bigint unidad_id PK,FK
    }
    eventos ||--o{ evento_unidad : ""
    unidades ||--o{ evento_unidad : ""
    voluntarios |o--o{ eventos : ""
```

| Tabla | Para qué sirve |
|---|---|
| `eventos` | Actividades del grupo: día de actividades, salidas, excursiones, campamentos y eventos especiales, con estado y responsable |
| `evento_unidad` | Unidades que participan cuando el evento no es de todo el grupo (muchos a muchos). Se usa para el alcance: un RU ve los de su unidad y los de grupo |

## Módulo Financiamiento

| Tabla | Para qué sirve |
|---|---|
| `items_presupuestarios` | Plan de cuentas de ingresos y egresos |
| `centros_costo` | Grupo o unidad a la que se imputa cada movimiento |
| `movimientos` | Ingresos y egresos con comprobante correlativo por año. Se anulan, nunca se borran |
| `cierres_mensuales` | Saldos de cada mes cerrado (libro de control DAF-FOR-02) |
| `conceptos_cobro` | Cuotas y cobros (cuota anual, campamento...) con monto sugerido |
| `cargos` | Deuda de cada beneficiario por concepto, con vencimiento y estado |
| `abonos` | Pagos aplicados a un cargo, ligados al movimiento de ingreso |

## Módulo Portal de pagos

| Tabla | Para qué sirve |
|---|---|
| `pagos_informados` | Transferencias que informa el apoderado, con comprobante. Tesorería las aprueba o las rechaza |
| `pago_informado_cargo` | Cómo se reparte una transferencia entre los cargos que paga |

## Tablas de soporte

| Tabla | Para qué sirve |
|---|---|
| `usuario_claims`, `usuario_logins`, `usuario_tokens`, `rol_claims` | Tablas internas de ASP.NET Identity |
| `data_protection_keys` | Llaves de cifrado de la ficha médica. Se guardan en la base de datos para que sobrevivan a los reinicios. **Excluida de la bitácora** |
| `__EFMigrationsHistory` | Migraciones aplicadas |

## Cambios respecto de `schema.sql`

| Cambio | Motivo |
|---|---|
| `usuarios.debe_cambiar_password` | Forzar el cambio de la contraseña temporal en el primer ingreso |
| `fichas_medicas.actualizado_por` pasa de `ON DELETE CASCADE` a `SET NULL` | Eliminar la cuenta de quien editó una ficha no debe borrar la ficha del beneficiario |
| `fichas_medicas.prevision` y `grupo_sanguineo` pasan de `varchar(40)`/`varchar(5)` a `text` | Se guardan cifradas y el texto cifrado es más largo; la API valida el largo antes de cifrar |
| Nueva tabla `data_protection_keys` | Persistir las llaves de cifrado |
| `configuracion_grupo` con las reglas del PGS (`limites_por_rama`, vigencias, edades, inscripción impaga) | "Un solo sistema configurable": los límites se editan sin tocar el código |
| Nueva tabla `tipos_cargo`; `cargos_voluntario.cargo` (texto) pasa a `tipo_cargo_id` | Cargos del catálogo del PGS; la migración tradujo los cargos escritos a mano y guardó el texto original en `detalle` |
| `beneficiarios` y `voluntarios`: autorización de imagen, certificados y categoría | Requisitos del PGS que el inicio avisa cuando vencen |
| `bienes.unidad_id`, `tipo_recurso`, `fecha_vencimiento`, `stock_minimo` y nueva tabla `reservas_bien` | Material de grupo y de unidad, control por tipo de recurso y reservas para actividades |
| `fichas_medicas.formulario`, consentimiento y revisión | Formato oficial de la AGSCH; las fichas existentes se pasaron al formato nuevo al iniciar la API |
| Nuevas tablas `eventos` y `evento_unidad` | Módulo Eventos |

## Normalización

El modelo está en **tercera forma normal (3FN)** en lo que es dato del dominio:

- **1FN:** cada columna guarda un solo valor. Los conjuntos se modelan como tablas: los apoderados de un beneficiario (`beneficiario_apoderado`), las unidades de un evento (`evento_unidad`), los cargos de un voluntario (`cargos_voluntario`) y cómo se reparte una transferencia (`pago_informado_cargo`).
- **2FN:** las tablas con clave compuesta (`beneficiario_apoderado`, `evento_unidad`, `pago_informado_cargo`, `usuario_rol`) solo guardan datos que dependen de la clave completa, como el parentesco o el monto aplicado.
- **3FN:** no hay datos que dependan de otra columna que no sea la clave. El nombre de la unidad, del cargo o de la categoría está en su propia tabla y se referencia por id; la edad se calcula desde la fecha de nacimiento y el disponible de un ítem desde sus préstamos y reservas, en vez de guardarlos.

Excepciones decididas a propósito:

| Caso | Por qué |
|---|---|
| `fichas_medicas.formulario` guarda la ficha AGSCH como un JSON cifrado | Son ~90 campos que solo se leen y escriben juntos y siempre cifrados; separarlos en columnas o tablas no permitiría consultarlos (están cifrados) y complicaría el formato oficial cuando cambie. Las columnas de resumen (alergias, medicamentos...) duplican lo esencial para emergencias y se recalculan desde el formulario en cada guardado |
| `configuracion_grupo.limites_por_rama` guarda los tamaños por rama como JSON | Es configuración de una sola fila, sin relaciones ni consultas por rama |
| `cierres_mensuales` guarda los saldos de cada mes | Son una foto del libro de control al cerrar el mes (DAF-FOR-02); no deben cambiar aunque después se corrija algo |
| `bitacora.antes` y `despues` en `jsonb` | Registro de auditoría de cualquier tabla; no forma parte del dominio |
