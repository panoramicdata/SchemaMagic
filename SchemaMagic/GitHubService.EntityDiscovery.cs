using Octokit;
using SchemaMagic.Core;

namespace SchemaMagic;

public partial class GitHubService
{
	private const int MaxFilesToScan = 500;

	private async Task<List<DbContextFileInfo>> FindDbContextFilesAsync(string owner, string repo, TreeResponse tree)
	{
		var dbContextFiles = new List<DbContextFileInfo>();
		var candidates = tree.Tree
			.Where(item => item.Type == TreeType.Blob && GitHubSourceHelpers.IsDbContextCandidatePath(item.Path))
			.ToList();

		Console.WriteLine($"📁 Found {candidates.Count} potential DbContext files");

		foreach (var file in candidates)
		{
			var content = await TryGetFileContentAsync(owner, repo, file.Path);
			if (content is not null && GitHubSourceHelpers.IsDbContextFile(content))
			{
				dbContextFiles.Add(new DbContextFileInfo
				{
					FileName = Path.GetFileName(file.Path),
					FilePath = file.Path,
					Content = content,
					Repository = $"{owner}/{repo}"
				});
			}
		}

		return dbContextFiles;
	}

	private async Task<Dictionary<string, string>> FindEntityFilesAsync(
		string owner,
		string repo,
		TreeResponse tree,
		List<string> entityNames)
	{
		var sourceFiles = tree.Tree
			.Where(item => item.Type == TreeType.Blob && item.Path.EndsWith(".cs", StringComparison.OrdinalIgnoreCase))
			.ToList();

		var entityFiles = await FindEntityFilesByNameAsync(owner, repo, sourceFiles, entityNames);

		if (entityFiles.Count < entityNames.Count)
		{
			var remaining = entityNames.Where(e => !entityFiles.ContainsKey(e)).ToHashSet();
			await SearchSourceFilesForEntitiesAsync(owner, repo, sourceFiles, remaining, entityFiles);
		}

		Console.WriteLine($"   📊 Found {entityFiles.Count}/{entityNames.Count} entity files");
		return entityFiles;
	}

	// Strategy 1: files named exactly like the entity
	private async Task<Dictionary<string, string>> FindEntityFilesByNameAsync(
		string owner,
		string repo,
		List<TreeItem> sourceFiles,
		List<string> entityNames)
	{
		var entityFiles = new Dictionary<string, string>();
		var entitySet = entityNames.ToHashSet();

		foreach (var file in sourceFiles.Where(f => entitySet.Contains(Path.GetFileNameWithoutExtension(f.Path))))
		{
			var className = Path.GetFileNameWithoutExtension(file.Path);
			var content = await TryGetFileContentAsync(owner, repo, file.Path);
			if (content is not null && GitHubSourceHelpers.ContainsClassDefinition(content, className))
			{
				entityFiles[className] = content;
			}
		}

		return entityFiles;
	}

	// Strategy 2: scan source files for class definitions, likeliest folders first
	private async Task SearchSourceFilesForEntitiesAsync(
		string owner,
		string repo,
		List<TreeItem> sourceFiles,
		HashSet<string> remaining,
		Dictionary<string, string> entityFiles)
	{
		var filesToScan = sourceFiles
			.Where(item => !item.Path.Contains("/bin/") && !item.Path.Contains("/obj/"))
			.OrderBy(item => GitHubSourceHelpers.EntityDirectoryPriority(item.Path))
			.ThenBy(item => item.Path)
			.Take(MaxFilesToScan);

		Console.WriteLine($"   🔍 {remaining.Count} entities still missing, scanning source files");

		try
		{
			foreach (var file in filesToScan.TakeWhile(_ => remaining.Count > 0))
			{
				var content = await TryGetFileContentAsync(owner, repo, file.Path);
				if (content is not null)
				{
					MoveFoundEntities(content, remaining, entityFiles);
				}
			}
		}
		catch (RateLimitExceededException)
		{
			Console.WriteLine("   ⚠️ GitHub API rate limit reached. Consider providing --github-token");
		}
	}

	private static void MoveFoundEntities(string content, HashSet<string> remaining, Dictionary<string, string> entityFiles)
	{
		foreach (var entityName in remaining.Where(e => GitHubSourceHelpers.ContainsClassDefinition(content, e)).ToList())
		{
			entityFiles[entityName] = content;
			remaining.Remove(entityName);
		}
	}
}
