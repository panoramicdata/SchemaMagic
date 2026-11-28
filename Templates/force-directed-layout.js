// ========================================
// SMART LAYERED SCHEMA LAYOUT
// Deterministic Sugiyama-style layout:
//   1. Split the schema into connected components
//   2. Assign each table to a column (BFS layering from a pseudo-peripheral root)
//   3. Reduce relationship-line crossings (barycenter ordering sweeps)
//   4. Vertically align tables with their relationship partners
//      (least-squares 1D placement that preserves order and spacing)
//   5. Pack components (and unconnected tables) into a compact block
// Auto-layout only runs when no saved document state exists;
// user positioning is always respected once a document has been customized.
// ========================================

const LAYOUT_CONFIG = {
	columnGap: 550, // Horizontal corridor between columns (room for orthogonal edge routing + crow's feet)
	rowGap: 130, // Vertical space between stacked tables in a column
	componentGap: 700, // Space between separate connected components
	singletonGap: 150, // Grid spacing between unconnected tables
	orderingSweeps: 8, // Barycenter crossing-reduction passes
	alignmentPasses: 12, // Vertical neighbor-alignment relaxation passes
	minColumnHeight: 3000, // Never split a column shorter than this
	maxColumnHeight: 13000, // Hard cap: split taller columns into side-by-side banks
	gridSize: 50, // Snap-to-grid size
};

function snapToLayoutGrid(value) {
	return Math.round(value / LAYOUT_CONFIG.gridSize) * LAYOUT_CONFIG.gridSize;
}

/**
 * Entry point used by schema-generation.js.
 * Uses saved positions when the document has been customized,
 * otherwise computes a fresh smart layout.
 */
function calculateSmartTablePositions() {
	const entityNames = Object.keys(entities);

	if (hasSavedDocumentState()) {
		console.log(
			"Using saved positions (no auto-layout)",
		);
		return convertSavedToStandardFormat(
			loadSavedDocumentPositions(),
			entityNames,
		);
	}

	console.log(
		"No saved state found, computing smart layout for document", DOCUMENT_GUID,
	);
	return computeSmartLayout(entityNames);
}

// Backwards-compatible alias (older callers/templates)
function calculateTablePositionsWithForces() {
	return calculateSmartTablePositions();
}

/**
 * Load saved positions for this specific document
 */
function loadSavedDocumentPositions() {
	try {
		const saved = localStorage.getItem(STORAGE_KEYS.tablePositions);
		if (saved) {
			return JSON.parse(saved);
		}
	} catch (e) {
		console.warn("Failed to load saved document positions:", e);
	}
	return null;
}

/**
 * Convert saved positions to standard format
 */
function convertSavedToStandardFormat(savedPositions, entityNames) {
	const positions = {};

	entityNames.forEach((entityName) => {
		let x, y;
		if (savedPositions && savedPositions[entityName]) {
			x = savedPositions[entityName].x;
			y = savedPositions[entityName].y;
		} else {
			// Default position for new entities
			x = 500;
			y = 500;
		}

		if (snapToGrid) {
			x = snapToLayoutGrid(x);
			y = snapToLayoutGrid(y);
		}

		positions[entityName] = { x, y };
	});

	return positions;
}

/**
 * Compute a full smart layout for the given entities.
 * Returns { entityName: { x, y } } with top-left coordinates.
 */
function computeSmartLayout(entityNames) {
	if (entityNames.length === 0) return {};

	const relationships = extractRelationships();
	const graph = buildLayoutGraph(entityNames, relationships);
	const dims = {};
	entityNames.forEach((name) => {
		dims[name] = getTableDimensions(name);
	});

	// Split into connected components (deterministic order)
	const components = findConnectedComponents(entityNames, graph);

	const blocks = [];
	const singletons = [];

	components.forEach((component) => {
		if (component.length === 1) {
			singletons.push(component[0]);
		} else {
			blocks.push(layoutComponent(component, graph, dims));
		}
	});

	// Unconnected tables become one compact alphabetical grid block
	if (singletons.length > 0) {
		singletons.sort();
		blocks.push(layoutSingletonGrid(singletons, dims));
	}

	console.log(
		"Smart layout components:", components.length, "unconnected tables:", singletons.length,
	);

	// Pack component blocks into a compact overall arrangement
	const packed = packBlocks(blocks);

	return finalizePositions(packed);
}

/**
 * Build a weighted undirected adjacency map from FK relationships.
 * Parallel FKs between the same pair increase the edge weight.
 * Self-referential FKs are ignored for layout purposes.
 */
function buildLayoutGraph(entityNames, relationships) {
	const adjacency = {};
	entityNames.forEach((name) => {
		adjacency[name] = new Map();
	});

	relationships.forEach((rel) => {
		if (rel.from === rel.to) return; // self-loops don't influence placement
		if (!adjacency[rel.from] || !adjacency[rel.to]) return;
		adjacency[rel.from].set(
			rel.to,
			(adjacency[rel.from].get(rel.to) || 0) + 1,
		);
		adjacency[rel.to].set(
			rel.from,
			(adjacency[rel.to].get(rel.from) || 0) + 1,
		);
	});

	return adjacency;
}

/**
 * Find connected components, largest first (ties broken alphabetically)
 */
function findConnectedComponents(entityNames, graph) {
	const visited = new Set();
	const components = [];
	const sortedNames = [...entityNames].sort();

	sortedNames.forEach((start) => {
		if (visited.has(start)) return;

		const component = [];
		const queue = [start];
		visited.add(start);

		while (queue.length > 0) {
			const node = queue.shift();
			component.push(node);
			const neighbors = [...graph[node].keys()].sort();
			neighbors.forEach((neighbor) => {
				if (!visited.has(neighbor)) {
					visited.add(neighbor);
					queue.push(neighbor);
				}
			});
		}

		components.push(component);
	});

	components.sort((a, b) => b.length - a.length || a[0].localeCompare(b[0]));
	return components;
}
