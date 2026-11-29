using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EcosistemaScout.Api.Datos.Migraciones
{
    /// <inheritdoc />
    public partial class FichaMedicaFormatoAgsch : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "consentimiento_el",
                table: "fichas_medicas",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "consentimiento_por",
                table: "fichas_medicas",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "formulario",
                table: "fichas_medicas",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "revisada_el",
                table: "fichas_medicas",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "revisada_por",
                table: "fichas_medicas",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_fichas_medicas_consentimiento_por",
                table: "fichas_medicas",
                column: "consentimiento_por");

            migrationBuilder.CreateIndex(
                name: "ix_fichas_medicas_revisada_por",
                table: "fichas_medicas",
                column: "revisada_por");

            migrationBuilder.AddForeignKey(
                name: "fk_fichas_medicas_usuarios_consentimiento_por",
                table: "fichas_medicas",
                column: "consentimiento_por",
                principalTable: "usuarios",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "fk_fichas_medicas_usuarios_revisada_por",
                table: "fichas_medicas",
                column: "revisada_por",
                principalTable: "usuarios",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_fichas_medicas_usuarios_consentimiento_por",
                table: "fichas_medicas");

            migrationBuilder.DropForeignKey(
                name: "fk_fichas_medicas_usuarios_revisada_por",
                table: "fichas_medicas");

            migrationBuilder.DropIndex(
                name: "ix_fichas_medicas_consentimiento_por",
                table: "fichas_medicas");

            migrationBuilder.DropIndex(
                name: "ix_fichas_medicas_revisada_por",
                table: "fichas_medicas");

            migrationBuilder.DropColumn(
                name: "consentimiento_el",
                table: "fichas_medicas");

            migrationBuilder.DropColumn(
                name: "consentimiento_por",
                table: "fichas_medicas");

            migrationBuilder.DropColumn(
                name: "formulario",
                table: "fichas_medicas");

            migrationBuilder.DropColumn(
                name: "revisada_el",
                table: "fichas_medicas");

            migrationBuilder.DropColumn(
                name: "revisada_por",
                table: "fichas_medicas");
        }
    }
}
