namespace SchemaMagic.Core;

/// <summary>
/// A DbContext source file found in a GitHub repository.
/// </summary>
public class DbContextFileInfo
{
	/// <summary>Gets or sets the file name.</summary>
	public string FileName { get; set; } = string.Empty;

	/// <summary>Gets or sets the path of the file within the repository.</summary>
	public string FilePath { get; set; } = string.Empty;

	/// <summary>Gets or sets the source text of the file.</summary>
	public string Content { get; set; } = string.Empty;

	/// <summary>Gets or sets the owner/name of the repository that holds the file.</summary>
	public string Repository { get; set; } = string.Empty;
}
