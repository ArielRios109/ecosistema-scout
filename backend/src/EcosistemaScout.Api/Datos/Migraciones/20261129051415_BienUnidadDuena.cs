using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EcosistemaScout.Api.Datos.Migraciones
{
    /// <inheritdoc />
    public partial class BienUnidadDuena : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "unidad_id",
                table: "bienes",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_bienes_unidad_id",
                table: "bienes",
                column: "unidad_id");

            migrationBuilder.AddForeignKey(
                name: "fk_bienes_unidades_unidad_id",
                table: "bienes",
                column: "unidad_id",
                principalTable: "unidades",
                principalColumn: "id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_bienes_unidades_unidad_id",
                table: "bienes");

            migrationBuilder.DropIndex(
                name: "ix_bienes_unidad_id",
                table: "bienes");

            migrationBuilder.DropColumn(
                name: "unidad_id",
                table: "bienes");
        }
    }
}
