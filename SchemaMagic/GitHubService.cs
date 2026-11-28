using Octokit;
using SchemaMagic.Core;

namespace SchemaMagic;

public partial class GitHubService
{
	private readonly GitHubClient _gitHubClient;

	public GitHubService() : this(null)
	{
	}

	public GitHubService(string? accessToken)
	{
		_gitHubClient = new GitHubClient(new ProductHeaderValue("SchemaMagic-CLI"));

		if (!string.IsNullOrEmpty(accessToken))
		{
			_gitHubClient.Credentials = new Credentials(accessToken);
		}
	}

	public async Task<RepositoryAnalysisResult> AnalyzeRepositoryAsync(string repoUrl)
	{
		var (owner, name) = GitHubSourceHelpers.ParseRepositoryUrl(repoUrl)
			?? throw new ArgumentException("Invalid GitHub repository URL");

		try
		{
			return await AnalyzeAsync(owner, name);
		}
		catch (NotFoundException)
		{
			throw new InvalidOperationException($"Repository '{owner}/{name}' not found or you don't have access.");
		}
		catch (RateLimitExceededException)
		{
			throw new InvalidOperationException("GitHub API rate limit exceeded. Please provide a Personal Access Token with --github-token.");
		}
		catch (AuthorizationException)
		{
			throw new InvalidOperationException("Authorization failed. If this is a private repository, provide a Personal Access Token with --github-token.");
		}
	}

	// Kept for backward compatibility
	public async Task<List<DbContextFileInfo>> FindDbContextFilesAsync(string repoUrl)
	{
		var result = await AnalyzeRepositoryAsync(repoUrl);
		return result.DbContextFiles;
	}

	private async Task<RepositoryAnalysisResult> AnalyzeAsync(string owner, string name)
	{
		Console.WriteLine($"🔍 Accessing repository: {owner}/{name}");
		var repository = await _gitHubClient.Repository.Get(owner, name);
		var tree = await _gitHubClient.Git.Tree.GetRecursive(owner, name, repository.DefaultBranch);
		Console.WriteLine($"📁 Default branch {repository.DefaultBranch} has {tree.Tree.Count} files");

		var result = new RepositoryAnalysisResult
		{
			Repository = $"{owner}/{name}",
			DbContextFiles = await FindDbContextFilesAsync(owner, name, tree)
		};

		foreach (var dbContextFile in result.DbContextFiles)
		{
			var entityNames = GitHubSourceHelpers.ExtractEntityNames(dbContextFile.Content);
			Console.WriteLine($"🔍 {dbContextFile.FileName}: {entityNames.Count} entity types");

			var entityFiles = await FindEntityFilesAsync(owner, name, tree, entityNames);
			foreach (var (entityName, content) in entityFiles)
			{
				result.EntityFiles.TryAdd(entityName, content);
			}
		}

		return result;
	}

	private async Task<string?> TryGetFileContentAsync(string owner, string repo, string path)
	{
		try
		{
			return await GetFileContentAsync(owner, repo, path);
		}
		catch (Exception ex) when (ex is not RateLimitExceededException)
		{
			Console.WriteLine($"   ⚠️ Error reading {path}: {ex.Message}");
			return null;
		}
	}

	private async Task<string> GetFileContentAsync(string owner, string repo, string path)
	{
		var fileContent = await _gitHubClient.Repository.Content.GetAllContents(owner, repo, path);
		var content = fileContent.FirstOrDefault();

		if (content?.Type == ContentType.File)
		{
			return GitHubSourceHelpers.DecodeFileContent(content.EncodedContent, content.Content);
		}

		return string.Empty;
	}
}

public class RepositoryAnalysisResult
{
	public string Repository { get; set; } = string.Empty;
	public List<DbContextFileInfo> DbContextFiles { get; set; } = [];
	public Dictionary<string, string> EntityFiles { get; set; } = [];
}
