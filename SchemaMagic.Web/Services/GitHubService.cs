using Octokit;
using SchemaMagic.Core;

namespace SchemaMagic.Web.Services;

public partial class GitHubService
{
	private const string RateLimitMessage = "GitHub API rate limit exceeded. Please provide a Personal Access Token for higher limits, or try again later.";

	private readonly GitHubClient _gitHubClient = new(new ProductHeaderValue("SchemaMagic-Web"));

	// GitHub Personal Access Token for private repositories
	public void SetAccessToken(string accessToken)
	{
		if (!string.IsNullOrEmpty(accessToken))
		{
			_gitHubClient.Credentials = new Credentials(accessToken);
		}
	}

	public async Task<List<DbContextFileInfo>> FindDbContextFilesAsync(string repoUrl, string? accessToken)
	{
		var (owner, name) = GitHubSourceHelpers.ParseRepositoryUrl(repoUrl)
			?? throw new ArgumentException("Invalid GitHub repository URL");

		if (!string.IsNullOrEmpty(accessToken))
		{
			SetAccessToken(accessToken);
		}

		try
		{
			await EnsureRepositoryAccessibleAsync(owner, name, accessToken);

			// Code search is faster but needs authentication; the tree search works for public repositories
			var found = string.IsNullOrEmpty(accessToken) ? null : await TryCodeSearchAsync(owner, name);
			return found ?? await FallbackTreeSearch(owner, name);
		}
		catch (Exception ex) when (ex is not InvalidOperationException)
		{
			throw new InvalidOperationException(DescribeAccessFailure(ex));
		}
	}

	private static string DescribeAccessFailure(Exception ex) => ex switch
	{
		RateLimitExceededException => RateLimitMessage,
		AuthorizationException => "Access denied. This appears to be a private repository. Please provide a valid Personal Access Token with repository read permissions.",
		_ when ex.Message.Contains("API rate limit exceeded") => RateLimitMessage,
		_ => $"Error accessing GitHub repository: {ex.Message}"
	};

	public async Task<string> GetFileContentAsync(string owner, string repo, string path)
	{
		try
		{
			var entries = await _gitHubClient.Repository.Content.GetAllContents(owner, repo, path);
			var first = entries.FirstOrDefault();

			return first?.Type == ContentType.File
				? GitHubSourceHelpers.DecodeFileContent(first.EncodedContent, first.Content)
				: string.Empty;
		}
		catch (Exception ex)
		{
			throw new InvalidOperationException($"Error getting file content from '{path}': {ex.Message}");
		}
	}

	public async Task<bool> ValidateAccessTokenAsync(string accessToken)
	{
		try
		{
			var tempClient = new GitHubClient(new ProductHeaderValue("SchemaMagic-Web"))
			{
				Credentials = new Credentials(accessToken)
			};

			return await tempClient.User.Current() is not null;
		}
		catch
		{
			return false;
		}
	}
}
