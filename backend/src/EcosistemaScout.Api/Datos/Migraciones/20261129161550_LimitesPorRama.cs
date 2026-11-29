using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EcosistemaScout.Api.Datos.Migraciones
{
    /// <inheritdoc />
    public partial class LimitesPorRama : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "maximo_patrulla",
                table: "configuracion_grupo");

            migrationBuilder.DropColumn(
                name: "maximo_por_unidad",
                table: "configuracion_grupo");

            migrationBuilder.DropColumn(
                name: "maximo_seisena",
                table: "configuracion_grupo");

            migrationBuilder.AddColumn<string>(
                name: "limites_por_rama",
                table: "configuracion_grupo",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "limites_por_rama",
                table: "configuracion_grupo");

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
        }
    }
}
