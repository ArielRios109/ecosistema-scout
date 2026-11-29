using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Miembros.Voluntarios;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Base.Autenticacion;

public record SolicitudLogin(
    [Required(ErrorMessage = "Ingresa tu correo.")][EmailAddress(ErrorMessage = "El correo no es válido.")][MaxLength(120, ErrorMessage = "El correo admite hasta 120 caracteres.")] string Email,
    [Required(ErrorMessage = "Ingresa tu contraseña.")][MaxLength(100, ErrorMessage = "La contraseña admite hasta 100 caracteres.")] string Password);

/// <param name="Cargo">Cargo vigente principal para mostrar en la barra (ej.: "RU · Tropa Lautaro"); null si no tiene.</param>
public record UsuarioActual(long Id, string Nombre, string Email, IReadOnlyList<string> Roles, bool DebeCambiarPassword = false,
    string? Cargo = null);

public record RespuestaLogin(string Token, DateTime Expira, UsuarioActual Usuario);

public record SolicitudCambiarPassword(
    [Required(ErrorMessage = "Ingresa tu contraseña actual.")][MaxLength(100, ErrorMessage = "La contraseña admite hasta 100 caracteres.")] string PasswordActual,
    [Required(ErrorMessage = "Ingresa la nueva contraseña.")][MinLength(8, ErrorMessage = "La nueva contraseña debe tener al menos 8 caracteres.")][MaxLength(100, ErrorMessage = "La nueva contraseña admite hasta 100 caracteres.")] string PasswordNueva);

/// <summary>Inicio de sesión con correo y contraseña; entrega un token JWT.</summary>
[ApiController]
[Route("api/auth")]
public class AuthController(
    AppDbContext db,
    UserManager<Usuario> usuarios,
    SignInManager<Usuario> acceso,
    ServicioTokens tokens,
    TimeProvider reloj) : ControllerBase
{
    /// <summary>Valida las credenciales y devuelve un token JWT.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType<ResponseData<RespuestaLogin>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ResponseData<object>>(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login(SolicitudLogin solicitud)
    {
        var usuario = await usuarios.FindByEmailAsync(solicitud.Email);
        if (usuario is null || !usuario.Activo)
        {
            return CredencialesInvalidas();
        }

        var resultado = await acceso.CheckPasswordSignInAsync(usuario, solicitud.Password, lockoutOnFailure: true);
        if (resultado.IsLockedOut)
        {
            return Unauthorized(ResponseData.Error(
                "Cuenta bloqueada temporalmente por demasiados intentos fallidos. Intenta en 15 minutos."));
        }
        if (!resultado.Succeeded)
        {
            return CredencialesInvalidas();
        }

        usuario.UltimoAcceso = reloj.GetUtcNow().UtcDateTime;
        await usuarios.UpdateAsync(usuario);

        var roles = (await usuarios.GetRolesAsync(usuario)).ToList();
        var (token, expira) = tokens.Generar(usuario, roles);

        var datos = new RespuestaLogin(token, expira, await ActualAsync(usuario, roles));
        var mensaje = usuario.DebeCambiarPassword
            ? "Ingresaste con una contraseña temporal: crea tu propia contraseña para continuar."
            : $"Bienvenido, {usuario.Nombre}.";
        return Ok(ResponseData.Ok(datos, mensaje));
    }

    /// <summary>
    /// Cambia la contraseña del usuario actual (obligatorio tras ingresar con una contraseña temporal)
    /// y entrega un token nuevo, ya sin la marca de cambio pendiente.
    /// </summary>
    [HttpPost("cambiar-password")]
    [Authorize]
    [PermitirConCambioPendiente]
    [ProducesResponseType<ResponseData<RespuestaLogin>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ResponseData<object>>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CambiarPassword(SolicitudCambiarPassword solicitud)
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var usuario = id is null ? null : await usuarios.FindByIdAsync(id);
        if (usuario is null || !usuario.Activo)
        {
            return Unauthorized(ResponseData.Error("Tu sesión ya no es válida. Vuelve a iniciar sesión."));
        }
        if (solicitud.PasswordActual == solicitud.PasswordNueva)
        {
            return BadRequest(ResponseData.Error("La nueva contraseña debe ser distinta de la actual."));
        }

        var resultado = await usuarios.ChangePasswordAsync(usuario, solicitud.PasswordActual, solicitud.PasswordNueva);
        if (!resultado.Succeeded)
        {
            return BadRequest(ResponseData.Error("No se pudo cambiar la contraseña.",
                resultado.Errors.Select(e => e.Description).ToList()));
        }

        usuario.DebeCambiarPassword = false;
        await usuarios.UpdateAsync(usuario);

        var roles = (await usuarios.GetRolesAsync(usuario)).ToList();
        var (token, expira) = tokens.Generar(usuario, roles);
        return Ok(ResponseData.Ok(new RespuestaLogin(token, expira, await ActualAsync(usuario, roles)), "Tu contraseña fue actualizada."));
    }

    /// <summary>Datos del usuario que hace la petición (requiere token).</summary>
    [HttpGet("me")]
    [Authorize]
    [PermitirConCambioPendiente]
    [ProducesResponseType<ResponseData<UsuarioActual>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ResponseData<object>>(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Me()
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var usuario = id is null ? null : await usuarios.FindByIdAsync(id);
        if (usuario is null || !usuario.Activo)
        {
            return Unauthorized(ResponseData.Error("Tu sesión ya no es válida. Vuelve a iniciar sesión."));
        }

        var roles = (await usuarios.GetRolesAsync(usuario)).ToList();
        return Ok(ResponseData.Ok(await ActualAsync(usuario, roles)));
    }

    private async Task<UsuarioActual> ActualAsync(Usuario usuario, IReadOnlyList<string> roles)
    {
        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var cargo = await db.CargosVoluntario.AsNoTracking()
            .Where(c => c.Voluntario.UsuarioId == usuario.Id && c.FechaInicio <= hoy && (c.FechaTermino == null || c.FechaTermino >= hoy))
            .OrderBy(c => c.TipoCargo.Orden)
            .Select(c => new { c.TipoCargoId, c.TipoCargo.Nombre, Unidad = c.Unidad == null ? null : c.Unidad.Nombre })
            .FirstOrDefaultAsync();
        var texto = cargo is null ? null
            : SiglaCargo(cargo.TipoCargoId, cargo.Nombre) + (cargo.Unidad is null ? "" : $" · {cargo.Unidad}");
        return new(usuario.Id, usuario.Nombre, usuario.Email!, roles, usuario.DebeCambiarPassword, texto);
    }

    /// <summary>Las siglas que se usan en el grupo para los cargos de dirigentes.</summary>
    private static string SiglaCargo(long tipoCargoId, string nombre) => tipoCargoId switch
    {
        TiposCargo.ResponsableGrupo => "RG",
        TiposCargo.AsistenteGrupo => "AG",
        4 => "RU",
        5 => "AU",
        _ => nombre,
    };

    private UnauthorizedObjectResult CredencialesInvalidas() =>
        Unauthorized(ResponseData.Error("Correo o contraseña incorrectos."));
}
