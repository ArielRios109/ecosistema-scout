using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace EcosistemaScout.Api.Datos.Migraciones
{
    /// <inheritdoc />
    public partial class InventarioTiposYReservas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_bienes_origen",
                table: "bienes");

            migrationBuilder.AddColumn<DateOnly>(
                name: "fecha_vencimiento",
                table: "bienes",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "stock_minimo",
                table: "bienes",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "tipo_recurso",
                table: "bienes",
                type: "character varying(12)",
                maxLength: 12,
                nullable: false,
                defaultValue: "equipo");

            migrationBuilder.CreateTable(
                name: "reservas_bien",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    bien_id = table.Column<long>(type: "bigint", nullable: false),
                    cantidad = table.Column<int>(type: "integer", nullable: false),
                    actividad = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    fecha_desde = table.Column<DateOnly>(type: "date", nullable: false),
                    fecha_hasta = table.Column<DateOnly>(type: "date", nullable: false),
                    estado = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    reservado_por = table.Column<long>(type: "bigint", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_reservas_bien", x => x.id);
                    table.CheckConstraint("ck_reservas_bien_cantidad", "cantidad > 0");
                    table.CheckConstraint("ck_reservas_bien_estado", "estado IN ('activa', 'cancelada', 'usada')");
                    table.ForeignKey(
                        name: "fk_reservas_bien_bienes_bien_id",
                        column: x => x.bien_id,
                        principalTable: "bienes",
                        principalColumn: "id");
                    table.ForeignKey(
                        name: "fk_reservas_bien_usuarios_reservado_por",
                        column: x => x.reservado_por,
                        principalTable: "usuarios",
                        principalColumn: "id");
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_bienes_origen",
                table: "bienes",
                sql: "origen IN ('propio', 'prestamo', 'consignacion', 'comodato', 'donacion', 'institucion')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_bienes_stock_minimo",
                table: "bienes",
                sql: "stock_minimo >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "ck_bienes_tipo_recurso",
                table: "bienes",
                sql: "tipo_recurso IN ('equipo', 'util', 'consumible', 'contenedor', 'perecible')");

            migrationBuilder.CreateIndex(
                name: "ix_reservas_bien_bien_id_estado",
                table: "reservas_bien",
                columns: new[] { "bien_id", "estado" });

            migrationBuilder.CreateIndex(
                name: "ix_reservas_bien_reservado_por",
                table: "reservas_bien",
                column: "reservado_por");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "reservas_bien");

            migrationBuilder.DropCheckConstraint(
                name: "ck_bienes_origen",
                table: "bienes");

            migrationBuilder.DropCheckConstraint(
                name: "ck_bienes_stock_minimo",
                table: "bienes");

            migrationBuilder.DropCheckConstraint(
                name: "ck_bienes_tipo_recurso",
                table: "bienes");

            migrationBuilder.DropColumn(
                name: "fecha_vencimiento",
                table: "bienes");

            migrationBuilder.DropColumn(
                name: "stock_minimo",
                table: "bienes");

            migrationBuilder.DropColumn(
                name: "tipo_recurso",
                table: "bienes");

            migrationBuilder.AddCheckConstraint(
                name: "ck_bienes_origen",
                table: "bienes",
                sql: "origen IN ('propio', 'prestamo', 'consignacion', 'comodato', 'donacion')");
        }
    }
}
