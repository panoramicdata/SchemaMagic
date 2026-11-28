/**
 * Lay out one connected component using a layered approach.
 * Returns { positions: { name: {x, y} }, width, height } with
 * positions normalized so the component's bounding box starts at (0, 0).
 */
function layoutComponent(nodes, graph, dims) {
	// --- 1. Layer assignment (columns) ---
	const layerOf = assignLayers(nodes, graph);
	let layerCount = 0;
	nodes.forEach((n) => {
		layerCount = Math.max(layerCount, layerOf[n] + 1);
	});

	const layers = Array.from({ length: layerCount }, () => []);
	[...nodes].sort().forEach((n) => layers[layerOf[n]].push(n));

	// --- 2. Crossing reduction (barycenter ordering sweeps) ---
	orderLayers(layers, graph);

	// --- 3. Split over-tall layers into side-by-side physical columns ---
	const columns = splitTallLayers(layers, dims);

	// --- 4. Coordinate assignment ---
	// Column x positions from cumulative column widths
	const columnX = [];
	let cumX = 0;
	columns.forEach((column, index) => {
		const colWidth = Math.max(...column.map((n) => dims[n].width));
		columnX[index] = { x: cumX, width: colWidth };
		cumX += colWidth + LAYOUT_CONFIG.columnGap;
	});

	// Initial vertical stacking (centered per column)
	const pos = {}; // name -> { x, y } (top-left)
	const columnOf = {};
	columns.forEach((column, colIndex) => {
		const stackHeight = columnStackHeight(column, dims);
		let y = -stackHeight / 2;
		column.forEach((name) => {
			const d = dims[name];
			pos[name] = {
				x:
					columnX[colIndex].x +
					(columnX[colIndex].width - d.width) / 2,
				y: y,
			};
			columnOf[name] = colIndex;
			y += d.height + LAYOUT_CONFIG.rowGap;
		});
	});

	// Vertical alignment: pull tables toward the average of their
	// relationship partners. Early passes may reorder tables within their
	// column (fixing partners separated by column banking); later passes
	// only fine-tune positions so the layout settles.
	for (let pass = 0; pass < LAYOUT_CONFIG.alignmentPasses; pass++) {
		const forward = pass % 2 === 0;
		const allowReorder = pass < LAYOUT_CONFIG.alignmentPasses / 2;
		const indices = forward
			? columns.map((_, i) => i)
			: columns.map((_, i) => columns.length - 1 - i);

		indices.forEach((colIndex) => {
			relaxColumn(columns[colIndex], graph, dims, pos, allowReorder);
		});
	}

	// --- 5. Normalize to (0, 0) and measure ---
	let minX = Infinity,
		minY = Infinity,
		maxX = -Infinity,
		maxY = -Infinity;
	nodes.forEach((name) => {
		const d = dims[name];
		minX = Math.min(minX, pos[name].x);
		minY = Math.min(minY, pos[name].y);
		maxX = Math.max(maxX, pos[name].x + d.width);
		maxY = Math.max(maxY, pos[name].y + d.height);
	});

	const positions = {};
	nodes.forEach((name) => {
		positions[name] = {
			x: pos[name].x - minX,
			y: pos[name].y - minY,
		};
	});

	return { positions, width: maxX - minX, height: maxY - minY };
}

/**
 * Assign tables to layers (columns) via BFS.
 * Root selection uses a double-BFS pseudo-diameter heuristic so the
 * component spreads across several columns with hubs in the middle,
 * instead of one giant column fanning out from the hub.
 */
function assignLayers(nodes, graph) {
	const sorted = [...nodes].sort();

	// Deterministic starting point: highest weighted degree
	const weightedDegree = (name) => {
		let sum = 0;
		graph[name].forEach((weight) => {
			sum += weight;
		});
		return sum;
	};
	let start = sorted[0];
	sorted.forEach((n) => {
		if (weightedDegree(n) > weightedDegree(start)) start = n;
	});

	// Double BFS: farthest node from the hub is a pseudo-peripheral root
	const firstPass = bfsDistances(start, graph);
	let root = start;
	sorted.forEach((n) => {
		if (firstPass[n] !== undefined && firstPass[n] > (firstPass[root] || 0))
			root = n;
	});

	return bfsDistances(root, graph);
}

/**
 * BFS distances from a root; only reaches the root's component
 */
function bfsDistances(root, graph) {
	const dist = { [root]: 0 };
	const queue = [root];

	while (queue.length > 0) {
		const node = queue.shift();
		const neighbors = [...graph[node].keys()].sort();
		neighbors.forEach((neighbor) => {
			if (dist[neighbor] === undefined) {
				dist[neighbor] = dist[node] + 1;
				queue.push(neighbor);
			}
		});
	}

	return dist;
}
