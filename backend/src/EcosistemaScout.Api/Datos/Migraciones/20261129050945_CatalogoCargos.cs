using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace EcosistemaScout.Api.Datos.Migraciones
{
    /// <inheritdoc />
    public partial class CatalogoCargos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "acta_referencia",
                table: "cargos_voluntario",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "designado_por",
                table: "cargos_voluntario",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "detalle",
                table: "cargos_voluntario",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "tipo_cargo_id",
                table: "cargos_voluntario",
                type: "bigint",
                nullable: false,
                defaultValue: 13L);

            migrationBuilder.CreateTable(
                name: "tipos_cargo",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    nombre = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    alcance = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    es_dirigente = table.Column<bool>(type: "boolean", nullable: false),
                    es_comite = table.Column<bool>(type: "boolean", nullable: false),
                    ve_todo_el_grupo = table.Column<bool>(type: "boolean", nullable: false),
                    orden = table.Column<short>(type: "smallint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tipos_cargo", x => x.id);
                    table.CheckConstraint("ck_tipos_cargo_alcance", "alcance IN ('grupo', 'unidad', 'libre')");
                });

            migrationBuilder.InsertData(
                table: "tipos_cargo",
                columns: new[] { "id", "alcance", "codigo", "es_comite", "es_dirigente", "nombre", "orden", "ve_todo_el_grupo" },
                values: new object[,]
                {
                    { 1L, "grupo", "responsable-grupo", false, true, "Responsable de Grupo", (short)1, true },
                    { 2L, "grupo", "asistente-grupo", false, true, "Asistente de Grupo", (short)2, true },
                    { 3L, "grupo", "secretaria-consejo", false, false, "Secretaría del Consejo", (short)3, true },
                    { 4L, "unidad", "responsable-unidad", false, true, "Responsable de Unidad", (short)4, false },
                    { 5L, "unidad", "asistente-unidad", false, true, "Asistente de Unidad", (short)5, false },
                    { 6L, "grupo", "presidencia-comite", true, false, "Presidencia del Comité", (short)6, false },
                    { 7L, "grupo", "tesoreria-comite", true, false, "Tesorería del Comité", (short)7, false },
                    { 8L, "grupo", "secretaria-comite", true, false, "Secretaría del Comité", (short)8, false },
                    { 9L, "unidad", "representante-rama", true, false, "Representante de rama", (short)9, false },
                    { 10L, "grupo", "representante-patrocinante", false, false, "Representante de la Institución Patrocinante", (short)10, false },
                    { 11L, "grupo", "asesor-religioso", false, false, "Asesora o asesor religioso", (short)11, false },
                    { 12L, "grupo", "comision-revisora", false, false, "Comisión Revisora de Cuentas", (short)12, false },
                    { 13L, "libre", "colaborador", false, false, "Colaborador o apoyo", (short)13, false }
                });

            migrationBuilder.CreateIndex(
                name: "ix_cargos_voluntario_tipo_cargo_id",
                table: "cargos_voluntario",
                column: "tipo_cargo_id");

            migrationBuilder.CreateIndex(
                name: "ix_tipos_cargo_codigo",
                table: "tipos_cargo",
                column: "codigo",
                unique: true);

            // Los cargos se escribían a mano: se traducen al catálogo por nombre. Lo que no se reconoce queda como
            // "Colaborador o apoyo" (13) y el texto original se conserva en el detalle.
            migrationBuilder.Sql("""
                UPDATE cargos_voluntario SET tipo_cargo_id = CASE translate(lower(trim(cargo)), 'áéíóú', 'aeiou')
                    WHEN 'responsable de grupo' THEN 1 WHEN 'jefe de grupo' THEN 1 WHEN 'jefa de grupo' THEN 1
                    WHEN 'asistente de grupo' THEN 2
                    WHEN 'secretaria del consejo' THEN 3 WHEN 'secretario del consejo' THEN 3
                    WHEN 'responsable de unidad' THEN 4 WHEN 'jefe de unidad' THEN 4 WHEN 'jefa de unidad' THEN 4
                    WHEN 'asistente de unidad' THEN 5
                    WHEN 'presidencia del comite' THEN 6 WHEN 'presidente del comite' THEN 6 WHEN 'presidenta del comite' THEN 6
                    WHEN 'tesoreria' THEN 7 WHEN 'tesoreria del comite' THEN 7 WHEN 'tesorero' THEN 7 WHEN 'tesorera' THEN 7
                    WHEN 'secretaria del comite' THEN 8
                    WHEN 'representante de rama' THEN 9
                    WHEN 'comision revisora' THEN 12 WHEN 'comision revisora de cuentas' THEN 12
                    ELSE 13 END;
                UPDATE cargos_voluntario SET detalle = left(cargo, 60) WHERE tipo_cargo_id = 13;
                UPDATE cargos_voluntario SET unidad_id = NULL
                    WHERE tipo_cargo_id IN (SELECT id FROM tipos_cargo WHERE alcance = 'grupo');
                """);

            migrationBuilder.DropColumn(
                name: "cargo",
                table: "cargos_voluntario");

            migrationBuilder.AddForeignKey(
                name: "fk_cargos_voluntario_tipos_cargo_tipo_cargo_id",
                table: "cargos_voluntario",
                column: "tipo_cargo_id",
                principalTable: "tipos_cargo",
                principalColumn: "id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_cargos_voluntario_tipos_cargo_tipo_cargo_id",
                table: "cargos_voluntario");

            migrationBuilder.DropTable(
                name: "tipos_cargo");

            migrationBuilder.DropIndex(
                name: "ix_cargos_voluntario_tipo_cargo_id",
                table: "cargos_voluntario");

            migrationBuilder.DropColumn(
                name: "acta_referencia",
                table: "cargos_voluntario");

            migrationBuilder.DropColumn(
                name: "designado_por",
                table: "cargos_voluntario");

            migrationBuilder.DropColumn(
                name: "detalle",
                table: "cargos_voluntario");

            migrationBuilder.DropColumn(
                name: "tipo_cargo_id",
                table: "cargos_voluntario");

            migrationBuilder.AddColumn<string>(
                name: "cargo",
                table: "cargos_voluntario",
                type: "character varying(60)",
                maxLength: 60,
                nullable: false,
                defaultValue: "");
        }
    }
}
