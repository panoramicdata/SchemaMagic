/**
 * Least-squares 1D placement: given items in fixed order with desired top
 * coordinates, minimum sizes and weights, find tops that respect order and
 * spacing while minimizing weighted squared deviation from desired positions.
 * Classic block-merging algorithm (as used in Brandes-Köpf style layouts).
 */
function placeSequence1D(entries) {
	const blocks = [];

	entries.forEach((entry) => {
		let block = {
			desiredTop: entry.desiredTop,
			weight: entry.weight,
			size: entry.size,
			entries: [entry],
		};

		// Merge with previous blocks while they would overlap
		while (blocks.length > 0) {
			const last = blocks[blocks.length - 1];
			if (last.desiredTop + last.size <= block.desiredTop) break;

			blocks.pop();
			const combinedWeight = last.weight + block.weight;
			const combinedDesired =
				(last.desiredTop * last.weight +
					(block.desiredTop - last.size) * block.weight) /
				combinedWeight;
			block = {
				desiredTop: combinedDesired,
				weight: combinedWeight,
				size: last.size + block.size,
				entries: [...last.entries, ...block.entries],
			};
		}

		blocks.push(block);
	});

	const tops = [];
	blocks.forEach((block) => {
		let y = block.desiredTop;
		block.entries.forEach((entry) => {
			tops.push(y);
			y += entry.size;
		});
	});

	return tops;
}

/**
 * Arrange unconnected tables into a compact alphabetical grid block
 */
function layoutSingletonGrid(singletons, dims) {
	const count = singletons.length;
	const columnsCount = Math.max(1, Math.ceil(Math.sqrt(count * 1.6)));

	const positions = {};
	let y = 0;
	let width = 0;

	for (let rowStart = 0; rowStart < count; rowStart += columnsCount) {
		const row = singletons.slice(rowStart, rowStart + columnsCount);
		let x = 0;
		let rowHeight = 0;
		row.forEach((name) => {
			positions[name] = { x, y };
			x += dims[name].width + LAYOUT_CONFIG.singletonGap;
			rowHeight = Math.max(rowHeight, dims[name].height);
		});
		width = Math.max(width, x - LAYOUT_CONFIG.singletonGap);
		y += rowHeight + LAYOUT_CONFIG.singletonGap;
	}

	return { positions, width, height: y - LAYOUT_CONFIG.singletonGap };
}

/**
 * Pack component blocks onto shelves, aiming for the canvas aspect ratio.
 * Blocks are placed largest-first, left-to-right, wrapping to a new shelf.
 */
function packBlocks(blocks) {
	if (blocks.length === 0) return { positions: {}, width: 0, height: 0 };

	const sorted = [...blocks].sort(
		(a, b) => b.height - a.height || b.width - a.width,
	);

	const totalArea = sorted.reduce(
		(sum, b) =>
			sum +
			(b.width + LAYOUT_CONFIG.componentGap) *
				(b.height + LAYOUT_CONFIG.componentGap),
		0,
	);
	const canvasAspect = CANVAS_WIDTH / CANVAS_HEIGHT;
	const maxBlockWidth = Math.max(...sorted.map((b) => b.width));
	const targetWidth = Math.max(
		maxBlockWidth,
		Math.sqrt(totalArea * canvasAspect),
	);

	const positions = {};
	let shelfX = 0;
	let shelfY = 0;
	let shelfHeight = 0;
	let totalWidth = 0;
	let totalHeight = 0;

	sorted.forEach((block) => {
		if (shelfX > 0 && shelfX + block.width > targetWidth) {
			// Wrap to next shelf
			shelfY += shelfHeight + LAYOUT_CONFIG.componentGap;
			shelfX = 0;
			shelfHeight = 0;
		}

		Object.keys(block.positions).forEach((name) => {
			positions[name] = {
				x: block.positions[name].x + shelfX,
				y: block.positions[name].y + shelfY,
			};
		});

		shelfX += block.width + LAYOUT_CONFIG.componentGap;
		shelfHeight = Math.max(shelfHeight, block.height);
		totalWidth = Math.max(totalWidth, shelfX - LAYOUT_CONFIG.componentGap);
		totalHeight = Math.max(totalHeight, shelfY + shelfHeight);
	});

	return { positions, width: totalWidth, height: totalHeight };
}

/**
 * Center the packed layout on the canvas, snap to grid and round.
 * Very large schemas expand the canvas so every table stays inside
 * the draggable boundary.
 */
function finalizePositions(packed) {
	const neededWidth = packed.width + BOUNDARY_MARGIN * 2;
	const neededHeight = packed.height + BOUNDARY_MARGIN * 2;
	if (neededWidth > CANVAS_WIDTH || neededHeight > CANVAS_HEIGHT) {
		CANVAS_WIDTH = Math.max(
			CANVAS_WIDTH,
			Math.ceil(neededWidth / 1000) * 1000,
		);
		CANVAS_HEIGHT = Math.max(
			CANVAS_HEIGHT,
			Math.ceil(neededHeight / 1000) * 1000,
		);
		console.log(
			"Expanded canvas to fit the layout:", CANVAS_WIDTH, CANVAS_HEIGHT,
		);
	}

	const offsetX = Math.max(
		BOUNDARY_MARGIN,
		(CANVAS_WIDTH - packed.width) / 2,
	);
	const offsetY = Math.max(
		BOUNDARY_MARGIN,
		(CANVAS_HEIGHT - packed.height) / 2,
	);

	const result = {};
	Object.keys(packed.positions).forEach((name) => {
		let x = packed.positions[name].x + offsetX;
		let y = packed.positions[name].y + offsetY;

		if (snapToGrid) {
			x = snapToLayoutGrid(x);
			y = snapToLayoutGrid(y);
		}

		result[name] = { x: Math.round(x), y: Math.round(y) };
	});

	console.log(
		"Smart layout complete for tables:", Object.keys(result).length,
	);
	return result;
}
