using Octokit;
using SchemaMagic.Core;

namespace SchemaMagic.Web.Services;

public partial class GitHubService
{
	private async Task EnsureRepositoryAccessibleAsync(string owner, string name, string? accessToken)
	{
		try
		{
			var repository = await _gitHubClient.Repository.Get(owner, name);

			if (repository.Private && string.IsNullOrEmpty(accessToken))
			{
				throw new InvalidOperationException($"Repository '{owner}/{name}' is private. Please provide a Personal Access Token with repository read permissions.");
			}
		}
		catch (NotFoundException)
		{
			throw new InvalidOperationException($"Repository '{owner}/{name}' does not exist or you don't have permission to access it. Please check the URL and try again.");
		}
		catch (RateLimitExceededException)
		{
			throw new InvalidOperationException(RateLimitMessage);
		}
		catch (AuthorizationException)
		{
			throw new InvalidOperationException("Authorization failed. If this is a private repository, please provide a valid Personal Access Token with repository read permissions.");
		}
	}

	// Returns null when the search cannot be used or found nothing, so the caller falls back
	private async Task<List<DbContextFileInfo>?> TryCodeSearchAsync(string owner, string name)
	{
		try
		{
			var searchRequest = new SearchCodeRequest("DbContext")
			{
				Repos = new RepositoryCollection { $"{owner}/{name}" },
				Extensions = ["cs"]
			};
			var searchResult = await _gitHubClient.Search.SearchCode(searchRequest);

			var dbContextFiles = new List<DbContextFileInfo>();
			foreach (var file in searchResult.Items)
			{
				var info = await TryReadDbContextAsync(owner, name, file.Path);
				if (info is not null)
				{
					dbContextFiles.Add(info);
				}
			}

			return dbContextFiles.Count > 0 || searchResult.TotalCount == 0 ? dbContextFiles : null;
		}
		catch (ApiValidationException)
		{
			Console.WriteLine("Code search requires auth - falling back to tree search");
			return null;
		}
	}

	private async Task<List<DbContextFileInfo>> FallbackTreeSearch(string owner, string repo)
	{
		try
		{
			var repository = await _gitHubClient.Repository.Get(owner, repo);
			var tree = await _gitHubClient.Git.Tree.GetRecursive(owner, repo, repository.DefaultBranch);

			var dbContextFiles = new List<DbContextFileInfo>();
			var candidates = tree.Tree
				.Where(item => item.Type == TreeType.Blob && GitHubSourceHelpers.IsDbContextCandidatePath(item.Path));

			foreach (var file in candidates)
			{
				try
				{
					var info = await TryReadDbContextAsync(owner, repo, file.Path);
					if (info is not null)
					{
						dbContextFiles.Add(info);
					}
				}
				catch (Exception ex)
				{
					Console.WriteLine($"Error reading {file.Path}: {ex.Message}");
				}
			}

			return dbContextFiles;
		}
		catch (Exception ex)
		{
			throw new InvalidOperationException($"Could not search repository tree: {ex.Message}");
		}
	}

	private async Task<DbContextFileInfo?> TryReadDbContextAsync(string owner, string repo, string path)
	{
		var content = await GetFileContentAsync(owner, repo, path);
		if (!GitHubSourceHelpers.IsDbContextFile(content))
		{
			return null;
		}

		return new DbContextFileInfo
		{
			FileName = Path.GetFileName(path),
			FilePath = path,
			Content = content,
			Repository = $"{owner}/{repo}"
		};
	}
}
