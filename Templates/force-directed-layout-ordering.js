/**
 * Barycenter crossing reduction: repeatedly reorder each layer by the
 * average position of each table's relationship partners in the
 * neighboring layer, sweeping left-to-right then right-to-left.
 */
function orderLayers(layers, graph) {
	// Current index of each node within its layer
	const indexOf = {};
	const refreshIndices = (layer) =>
		layer.forEach((n, i) => {
			indexOf[n] = i;
		});
	layers.forEach(refreshIndices);

	const sortByBarycenter = (layer, referenceLayer) => {
		const referenceSet = new Set(referenceLayer);
		const keyed = layer.map((name) => {
			let weightSum = 0;
			let weightedIndexSum = 0;
			graph[name].forEach((weight, neighbor) => {
				if (referenceSet.has(neighbor)) {
					weightSum += weight;
					weightedIndexSum += weight * indexOf[neighbor];
				}
			});
			// Tables with no partners in the reference layer keep their position
			const barycenter =
				weightSum > 0 ? weightedIndexSum / weightSum : indexOf[name];
			return { name, barycenter };
		});

		keyed.sort(
			(a, b) =>
				a.barycenter - b.barycenter || a.name.localeCompare(b.name),
		);
		const reordered = keyed.map((k) => k.name);
		layer.length = 0;
		layer.push(...reordered);
		refreshIndices(layer);
	};

	for (let sweep = 0; sweep < LAYOUT_CONFIG.orderingSweeps; sweep++) {
		if (sweep % 2 === 0) {
			// Left-to-right: order each layer by partners in the previous layer
			for (let k = 1; k < layers.length; k++) {
				sortByBarycenter(layers[k], layers[k - 1]);
			}
		} else {
			// Right-to-left: order each layer by partners in the next layer
			for (let k = layers.length - 2; k >= 0; k--) {
				sortByBarycenter(layers[k], layers[k + 1]);
			}
		}
	}
}

/**
 * Total stacked height of a column including row gaps
 */
function columnStackHeight(column, dims) {
	let height = 0;
	column.forEach((name, i) => {
		height += dims[name].height;
		if (i > 0) height += LAYOUT_CONFIG.rowGap;
	});
	return height;
}

/**
 * Split any layer whose stacked height is excessive into several
 * side-by-side physical columns, keeping the crossing-reduced order.
 */
function splitTallLayers(layers, dims) {
	// Aim for a roughly 4:3 component; cap column height accordingly
	let totalArea = 0;
	layers.forEach((layer) =>
		layer.forEach((name) => {
			totalArea +=
				(dims[name].width + LAYOUT_CONFIG.columnGap) *
				(dims[name].height + LAYOUT_CONFIG.rowGap);
		}),
	);
	const idealHeight = Math.sqrt(totalArea * 0.75); // height of a 4:3 rectangle with this area
	const maxColumnHeight = Math.min(
		Math.max(LAYOUT_CONFIG.minColumnHeight, idealHeight),
		LAYOUT_CONFIG.maxColumnHeight,
	);

	const columns = [];
	layers.forEach((layer) => {
		const stackHeight = columnStackHeight(layer, dims);
		if (stackHeight <= maxColumnHeight || layer.length <= 1) {
			columns.push([...layer]);
			return;
		}

		// Split into the fewest chunks that each fit the height budget
		const chunkCount = Math.ceil(stackHeight / maxColumnHeight);
		const targetPerChunk = Math.ceil(layer.length / chunkCount);
		for (let i = 0; i < layer.length; i += targetPerChunk) {
			columns.push(layer.slice(i, i + targetPerChunk));
		}
	});

	return columns.filter((c) => c.length > 0);
}

/**
 * One vertical relaxation step for a column: each table wants to be
 * centered on the weighted average of its relationship partners.
 * When allowReorder is set, tables may swap places within the column to
 * get closer to their partners; spacing is always preserved via
 * least-squares block placement.
 */
function relaxColumn(column, graph, dims, pos, allowReorder) {
	const entries = column.map((name) => {
		const d = dims[name];
		let weightSum = 0;
		let weightedCenterSum = 0;

		graph[name].forEach((weight, neighbor) => {
			if (pos[neighbor] === undefined) return;
			const neighborCenter = pos[neighbor].y + dims[neighbor].height / 2;
			weightSum += weight;
			weightedCenterSum += weight * neighborCenter;
		});

		const currentCenter = pos[name].y + d.height / 2;
		const desiredCenter =
			weightSum > 0 ? weightedCenterSum / weightSum : currentCenter;

		return {
			name,
			desiredTop: desiredCenter - d.height / 2,
			size: d.height + LAYOUT_CONFIG.rowGap,
			weight: Math.max(weightSum, 0.1),
		};
	});

	if (allowReorder) {
		entries.sort(
			(a, b) =>
				a.desiredTop - b.desiredTop || a.name.localeCompare(b.name),
		);
		column.length = 0;
		column.push(...entries.map((e) => e.name));
	}

	const tops = placeSequence1D(entries);
	column.forEach((name, i) => {
		pos[name].y = tops[i];
	});
}
