using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace EcosistemaScout.Api.Datos.Migraciones
{
    /// <inheritdoc />
    public partial class Eventos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "eventos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    titulo = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    inicio = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    fin = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    lugar = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    de_todo_el_grupo = table.Column<bool>(type: "boolean", nullable: false),
                    responsable_id = table.Column<long>(type: "bigint", nullable: true),
                    estado = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    descripcion = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    creado_por_id = table.Column<long>(type: "bigint", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_eventos", x => x.id);
                    table.CheckConstraint("ck_eventos_estado", "estado IN ('preparacion', 'confirmado', 'realizado', 'cancelado')");
                    table.CheckConstraint("ck_eventos_fechas", "fin >= inicio");
                    table.CheckConstraint("ck_eventos_tipo", "tipo IN ('dia-actividades', 'salida', 'excursion', 'campamento', 'especial')");
                    table.ForeignKey(
                        name: "fk_eventos_users_creado_por_id",
                        column: x => x.creado_por_id,
                        principalTable: "usuarios",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_eventos_voluntarios_responsable_id",
                        column: x => x.responsable_id,
                        principalTable: "voluntarios",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "evento_unidad",
                columns: table => new
                {
                    evento_id = table.Column<long>(type: "bigint", nullable: false),
                    unidad_id = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_evento_unidad", x => new { x.evento_id, x.unidad_id });
                    table.ForeignKey(
                        name: "fk_evento_unidad_eventos_evento_id",
                        column: x => x.evento_id,
                        principalTable: "eventos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_evento_unidad_unidades_unidad_id",
                        column: x => x.unidad_id,
                        principalTable: "unidades",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_evento_unidad_unidad_id",
                table: "evento_unidad",
                column: "unidad_id");

            migrationBuilder.CreateIndex(
                name: "ix_eventos_creado_por_id",
                table: "eventos",
                column: "creado_por_id");

            migrationBuilder.CreateIndex(
                name: "ix_eventos_inicio_fin",
                table: "eventos",
                columns: new[] { "inicio", "fin" });

            migrationBuilder.CreateIndex(
                name: "ix_eventos_responsable_id",
                table: "eventos",
                column: "responsable_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "evento_unidad");

            migrationBuilder.DropTable(
                name: "eventos");
        }
    }
}
