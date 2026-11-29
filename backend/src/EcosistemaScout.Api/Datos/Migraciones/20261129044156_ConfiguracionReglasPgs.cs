using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EcosistemaScout.Api.Datos.Migraciones
{
    /// <inheritdoc />
    public partial class ConfiguracionReglasPgs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "edad_egreso",
                table: "configuracion_grupo",
                type: "integer",
                nullable: false,
                defaultValue: 18);

            migrationBuilder.AddColumn<int>(
                name: "edad_maxima",
                table: "configuracion_grupo",
                type: "integer",
                nullable: false,
                defaultValue: 21);

            migrationBuilder.AddColumn<int>(
                name: "maximo_patrulla",
                table: "configuracion_grupo",
                type: "integer",
                nullable: false,
                defaultValue: 8);

            migrationBuilder.AddColumn<int>(
                name: "maximo_por_unidad",
                table: "configuracion_grupo",
                type: "integer",
                nullable: false,
                defaultValue: 32);

            migrationBuilder.AddColumn<int>(
                name: "maximo_seisena",
                table: "configuracion_grupo",
                type: "integer",
                nullable: false,
                defaultValue: 6);

            migrationBuilder.AddColumn<int>(
                name: "meses_vigencia_ficha",
                table: "configuracion_grupo",
                type: "integer",
                nullable: false,
                defaultValue: 3);

            migrationBuilder.AddColumn<int>(
                name: "meses_vigencia_imagen",
                table: "configuracion_grupo",
                type: "integer",
                nullable: false,
                defaultValue: 12);

            migrationBuilder.AddColumn<int>(
                name: "semanas_inscripcion_impaga",
                table: "configuracion_grupo",
                type: "integer",
                nullable: false,
                defaultValue: 2);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "edad_egreso",
                table: "configuracion_grupo");

            migrationBuilder.DropColumn(
                name: "edad_maxima",
                table: "configuracion_grupo");

            migrationBuilder.DropColumn(
                name: "maximo_patrulla",
                table: "configuracion_grupo");

            migrationBuilder.DropColumn(
                name: "maximo_por_unidad",
                table: "configuracion_grupo");

            migrationBuilder.DropColumn(
                name: "maximo_seisena",
                table: "configuracion_grupo");

            migrationBuilder.DropColumn(
                name: "meses_vigencia_ficha",
                table: "configuracion_grupo");

            migrationBuilder.DropColumn(
                name: "meses_vigencia_imagen",
                table: "configuracion_grupo");

            migrationBuilder.DropColumn(
                name: "semanas_inscripcion_impaga",
                table: "configuracion_grupo");
        }
    }
}
