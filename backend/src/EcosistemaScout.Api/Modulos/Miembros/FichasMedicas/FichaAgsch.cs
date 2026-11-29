using System.Text.Json;

namespace EcosistemaScout.Api.Modulos.Miembros.FichasMedicas;

/// <summary>
/// Contenido de la "Ficha Médica y de Necesidades Emocionales" con los bloques del formato oficial de la AGSCH.
/// Los datos personales y de grupo que ya están en Talí (nombre, RUN, fecha de nacimiento, grupo, rama, zona y
/// distrito) y los contactos de emergencia no se repiten aquí: se muestran desde Miembros.
/// Las preguntas Sí/No guardan "si", "no", "s/i" (sin información) o "n/a" (no aplica), como pide el formato.
/// Se guarda cifrado como un solo JSON.
/// </summary>
public record FichaAgsch
{
    // 1. Datos personales (lo que no está en Miembros)
    public string? Nacionalidad { get; init; }
    public string? NombreSocial { get; init; }
    public string? Genero { get; init; }
    public string? Estatura { get; init; }
    public string? Peso { get; init; }

    // 4. Datos previsionales
    /// <summary>fonasa, isapre, otro o s/i.</summary>
    public string? Prevision { get; init; }
    public string? PrevisionDetalle { get; init; }
    public string? SeguroComplementario { get; init; }
    public string? SeguroInstitucion { get; init; }

    // 5. Antecedentes médicos
    public string? GrupoSanguineo { get; init; }
    public string? TieneAlergias { get; init; }
    public string? Alergias { get; init; }
    public string? TieneIntolerancias { get; init; }
    public string? Intolerancias { get; init; }

    // 6. Enfermedades crónicas o importantes (códigos de EnfermedadesCronicas)
    public IReadOnlyList<string> Enfermedades { get; init; } = [];
    public string? EnfermedadOtra { get; init; }
    public string? EnfermedadesDetalle { get; init; }
    public string? Medicamentos { get; init; }

    // 7. Salud mental
    public string? DiagnosticoSaludMental { get; init; }
    public string? SaludMentalDetalle { get; init; }
    public string? TratamientoSaludMental { get; init; }
    public string? SaludMentalMedicamentos { get; init; }
    public string? ProfesionalTratante { get; init; }

    // 8. Historial clínico
    public string? Hospitalizaciones { get; init; }
    public string? HospitalizacionMotivo { get; init; }
    public string? HospitalizacionFecha { get; init; }
    public string? Cirugias { get; init; }
    public string? CirugiaDetalle { get; init; }
    public string? CirugiaFecha { get; init; }

    // 9. Condiciones recientes
    public string? MalestaresRecientes { get; init; }
    public string? MalestaresDetalle { get; init; }
    public string? TratamientoActual { get; init; }
    public string? TratamientoInicio { get; init; }
    public string? TratamientoMedicamentos { get; init; }

    // 10. Contacto con enfermedades infectocontagiosas y viajes
    public string? ExpuestoInfecciosas { get; init; }
    public string? InfecciosasDetalle { get; init; }
    public string? ViajoExtranjero { get; init; }
    public string? ViajePais { get; init; }
    public string? ViajeFecha { get; init; }
    public string? ViajeVacuna { get; init; }

    // 11. Vacunas
    public string? VacunasAlDia { get; init; }
    public string? OtraVacuna { get; init; }
    public string? OtraVacunaDetalle { get; init; }

    // 12. Gineco-obstétrica (si aplica)
    public string? AplicaGineco { get; init; }
    public string? Menstruacion { get; init; }
    /// <summary>regulares o irregulares.</summary>
    public string? Ciclos { get; init; }
    public string? Dismenorrea { get; init; }
    public string? MedicamentoColicos { get; init; }
    public string? Anticonceptivo { get; init; }
    public string? Embarazo { get; init; }
    public string? SemanasEmbarazo { get; init; }
    public string? UltimoControlEmbarazo { get; init; }

    // 13. Dental
    public string? UltimoControlDental { get; init; }
    public string? TratamientoDental { get; init; }
    public string? TratamientoDentalDetalle { get; init; }

    // 14. Necesidades y restricciones especiales (médicas, alimentarias, neurodivergencias, religiosas, ayudas técnicas)
    public string? NecesidadesEspeciales { get; init; }

    // 15. Registro de necesidades de regulación emocional (6 preguntas)
    public string? DiagnosticoCaracteristicas { get; init; }
    public string? DiagnosticoCaracteristicasDetalle { get; init; }
    public string? Intereses { get; init; }
    public string? SituacionesEstres { get; init; }
    public string? ApoyoComunicacion { get; init; }
    public string? DificultadesSensoriales { get; init; }
    public string? AyudaOrganizacion { get; init; }
    public string? OtrasNecesidades { get; init; }
    public string? Estrategias { get; init; }
    public string? Observaciones { get; init; }

    /// <summary>Fecha de llenado que pide el formato.</summary>
    public DateOnly? FechaLlenado { get; init; }
}

/// <summary>Valores permitidos, conversión a JSON y paso entre la ficha completa y el resumen que se guarda por columna.</summary>
public static class FormatoFichaAgsch
{
    public const int LargoMaximo = 1000;

    public static readonly IReadOnlyList<string> RespuestasSiNo = ["si", "no", "s/i", "n/a"];
    public static readonly IReadOnlyList<string> Previsiones = ["fonasa", "isapre", "otro", "s/i"];

    /// <summary>Enfermedades crónicas o importantes que lista el formato (las marcadas con * piden especificar).</summary>
    public static readonly IReadOnlyDictionary<string, string> EnfermedadesCronicas = new Dictionary<string, string>
    {
        ["diabetes"] = "Diabetes mellitus",
        ["asma"] = "Asma",
        ["alteraciones-sanguineas"] = "Alteraciones sanguíneas",
        ["hipertension"] = "Hipertensión arterial",
        ["tuberculosis"] = "Tuberculosis",
        ["autoinmune"] = "Enfermedad autoinmune",
        ["cardiaca"] = "Patología cardiaca",
        ["epilepsia"] = "Epilepsia",
        ["tiroides"] = "Hipo/Hipertiroidismo",
        ["dolor-cabeza"] = "Dolor de cabeza",
        ["renal"] = "Enfermedad renal",
        ["otra"] = "Otra",
    };

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static string Serializar(FichaAgsch ficha) => JsonSerializer.Serialize(ficha, Json);

    public static FichaAgsch? Deserializar(string? json) =>
        string.IsNullOrWhiteSpace(json) ? null : JsonSerializer.Deserialize<FichaAgsch>(json, Json);

    /// <summary>Errores de formato de la ficha completa (respuestas fuera de lista, largos, enfermedades desconocidas).</summary>
    public static IReadOnlyList<string> Validar(FichaAgsch f)
    {
        var errores = new List<string>();
        foreach (var propiedad in typeof(FichaAgsch).GetProperties().Where(p => p.PropertyType == typeof(string)))
        {
            if (propiedad.GetValue(f) is string texto && texto.Length > LargoMaximo)
            {
                errores.Add($"Un campo de la ficha supera los {LargoMaximo} caracteres.");
                break;
            }
        }
        string?[] siNo =
        [
            f.SeguroComplementario, f.TieneAlergias, f.TieneIntolerancias, f.DiagnosticoSaludMental, f.TratamientoSaludMental,
            f.Hospitalizaciones, f.Cirugias, f.MalestaresRecientes, f.TratamientoActual, f.ExpuestoInfecciosas, f.ViajoExtranjero,
            f.VacunasAlDia, f.OtraVacuna, f.AplicaGineco, f.Menstruacion, f.Dismenorrea, f.Embarazo, f.TratamientoDental,
            f.DiagnosticoCaracteristicas,
        ];
        if (siNo.Any(r => r is not null && !RespuestasSiNo.Contains(r)))
        {
            errores.Add("Las preguntas de Sí o No admiten Sí, No, Sin información (S/I) o No aplica (N/A).");
        }
        if (f.Prevision is not null && !Previsiones.Contains(f.Prevision)) errores.Add("La previsión no es válida.");
        if (f.Ciclos is not null and not ("regulares" or "irregulares" or "s/i" or "n/a")) errores.Add("Los ciclos no son válidos.");
        if (f.Enfermedades.Any(e => !EnfermedadesCronicas.ContainsKey(e))) errores.Add("Una de las enfermedades marcadas no es válida.");
        if (f.GrupoSanguineo is { } grupo && !System.Text.RegularExpressions.Regex.IsMatch(grupo, "^((A|B|AB|O)[+-]|S/I)$", System.Text.RegularExpressions.RegexOptions.IgnoreCase))
        {
            errores.Add("El grupo sanguíneo no es válido (ej.: O+, AB-, o S/I).");
        }
        return errores;
    }

    /// <summary>Arma la ficha completa a partir de los campos sueltos de antes (migración y formularios cortos).</summary>
    public static FichaAgsch DesdeCampos(string? prevision, string? grupoSanguineo, string? alergias, string? enfermedades,
        string? medicamentos, string? restricciones, string? necesidadesEmocionales, DateOnly? fechaLlenado) => new()
    {
        Prevision = prevision is null ? null
            : prevision.Contains("fonasa", StringComparison.OrdinalIgnoreCase) ? "fonasa"
            : prevision.Contains("isapre", StringComparison.OrdinalIgnoreCase) ? "isapre" : "otro",
        PrevisionDetalle = prevision is not null && !prevision.Contains("fonasa", StringComparison.OrdinalIgnoreCase) ? prevision : null,
        GrupoSanguineo = grupoSanguineo?.ToUpperInvariant(),
        TieneAlergias = alergias is null ? null : "si",
        Alergias = alergias,
        TieneIntolerancias = restricciones is null ? null : "si",
        Intolerancias = restricciones,
        Enfermedades = enfermedades is null ? [] : ["otra"],
        EnfermedadOtra = enfermedades,
        Medicamentos = medicamentos,
        Observaciones = necesidadesEmocionales,
        FechaLlenado = fechaLlenado,
    };

    /// <summary>Resumen por columna (también cifrado): lo que más se consulta en una emergencia.</summary>
    public static (string? Prevision, string? GrupoSanguineo, string? Alergias, string? Enfermedades, string? Medicamentos,
        string? Restricciones, string? NecesidadesEmocionales) Resumen(FichaAgsch f)
    {
        var prevision = f.Prevision switch
        {
            "fonasa" => "Fonasa",
            "isapre" => string.IsNullOrWhiteSpace(f.PrevisionDetalle) ? "Isapre"
                : f.PrevisionDetalle.Contains("isapre", StringComparison.OrdinalIgnoreCase) ? f.PrevisionDetalle : $"Isapre {f.PrevisionDetalle}",
            "otro" => f.PrevisionDetalle ?? "Otra",
            "s/i" => "S/I",
            _ => null,
        };
        var enfermedades = string.Join(", ", f.Enfermedades
            .Select(e => e == "otra" ? f.EnfermedadOtra : EnfermedadesCronicas[e])
            .Where(e => !string.IsNullOrWhiteSpace(e)));
        var emocional = string.Join(" ", new[] { f.DiagnosticoCaracteristicasDetalle, f.Observaciones }.Where(t => !string.IsNullOrWhiteSpace(t)));
        return (prevision, f.GrupoSanguineo, f.TieneAlergias == "si" ? f.Alergias : null,
            enfermedades.Length > 0 ? enfermedades : null, f.Medicamentos,
            f.TieneIntolerancias == "si" ? f.Intolerancias : null, emocional.Length > 0 ? emocional : null);
    }
}
