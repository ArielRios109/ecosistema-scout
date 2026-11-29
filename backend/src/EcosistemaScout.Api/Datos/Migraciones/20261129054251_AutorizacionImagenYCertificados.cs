using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EcosistemaScout.Api.Datos.Migraciones
{
    /// <inheritdoc />
    public partial class AutorizacionImagenYCertificados : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "categoria",
                table: "voluntarios",
                type: "character varying(15)",
                maxLength: 15,
                nullable: false,
                defaultValue: "activo");

            migrationBuilder.AddColumn<DateOnly>(
                name: "certificado_antecedentes_fecha",
                table: "voluntarios",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "certificado_inhabilidades_fecha",
                table: "voluntarios",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "autorizacion_imagen_fecha",
                table: "beneficiarios",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "autorizacion_imagen_revocada_el",
                table: "beneficiarios",
                type: "date",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_voluntarios_categoria",
                table: "voluntarios",
                sql: "categoria IN ('activo', 'colaborador', 'cooperador', 'honorario')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_voluntarios_categoria",
                table: "voluntarios");

            migrationBuilder.DropColumn(
                name: "categoria",
                table: "voluntarios");

            migrationBuilder.DropColumn(
                name: "certificado_antecedentes_fecha",
                table: "voluntarios");

            migrationBuilder.DropColumn(
                name: "certificado_inhabilidades_fecha",
                table: "voluntarios");

            migrationBuilder.DropColumn(
                name: "autorizacion_imagen_fecha",
                table: "beneficiarios");

            migrationBuilder.DropColumn(
                name: "autorizacion_imagen_revocada_el",
                table: "beneficiarios");
        }
    }
}
