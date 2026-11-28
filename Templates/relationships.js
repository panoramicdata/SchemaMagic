// Relationship lines generation and management with Crow's Foot notation
const MARKER_OFFSET = 50;
const SELF_REF_LOOP_WIDTH = 200;
const VERTICAL_DETOUR_THRESHOLD = 250;
const CROW_SIZE = 35; // Distance from table edge to the crow's foot tip
const CIRCLE_RADIUS = 20; // Radius of the optional indicator
const CIRCLE_GAP = 5;
const CIRCLE_OFFSET = CROW_SIZE + CIRCLE_RADIUS + CIRCLE_GAP;
// Must match the CSS .relationship-line stroke colour and width
const NOTATION_COLOR = "#2563eb";
const NOTATION_STROKE_WIDTH = 8;
const NOTATION_ANGLES = { right: 0, left: 180, up: -90, down: 90 };

function generateRelationships(svg) {
	if (!showRelationships) {
		return;
	}

	extractRelationships().forEach((relationship) => {
		createCrowsFootRelationshipLine(
			svg,
			relationship.from,
			relationship.to,
			relationship.property,
		);
	});
}

function findEntityByExactName(candidates) {
	return candidates.find((name) => entities[name]) || null;
}

function findFuzzyEntityMatch(foreignKeyName, candidate) {
	const fkLower = foreignKeyName.toLowerCase();
	const candidateLower = candidate.toLowerCase();
	return (
		Object.keys(entities).find(
			(entityName) =>
				fkLower.includes(entityName.toLowerCase()) ||
				entityName.toLowerCase().includes(candidateLower),
		) || null
	);
}

function findTargetEntity(foreignKeyName) {
	// Strategy 1: remove the Id suffix (DeviceId -> Device)
	const candidate = foreignKeyName.replace(/Id$/, "");

	// Strategy 2: common patterns, then fuzzy matching on names
	return (
		findEntityByExactName([
			candidate,
			foreignKeyName.replace(/Id$/, "Model"),
			foreignKeyName,
			foreignKeyName.replace(/Model$/, ""),
		]) || findFuzzyEntityMatch(foreignKeyName, candidate)
	);
}

function buildRoutePath(points) {
	return points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
}

// Route when the source table sits on the near side: direction is +1 (right) or -1 (left)
function buildSideToSideRoute(fromX, fromY, toX, toY, direction) {
	const verticalSeparation = Math.abs(fromY - toY);
	const horizontalSeparation = direction * (toX - fromX);
	const entryX = toX - direction * MARKER_OFFSET;

	const turnOffset =
		verticalSeparation > VERTICAL_DETOUR_THRESHOLD
			? Math.max(MARKER_OFFSET, horizontalSeparation * 0.4)
			: MARKER_OFFSET;
	const turnX = fromX + direction * turnOffset;

	return buildRoutePath([
		[fromX, fromY],
		[turnX, fromY],
		[turnX, toY],
		[entryX, toY],
		[toX, toY],
	]);
}

function computeRelationshipRoute(fromInfo, toInfo, isSelfReferential) {
	const fromY = fromInfo.y;
	const toY = toInfo.y;

	if (isSelfReferential) {
		const fromX = fromInfo.leftEdge;
		const toX = toInfo.leftEdge;
		const loopLeft = fromInfo.leftEdge - SELF_REF_LOOP_WIDTH;
		return {
			fromX,
			fromY,
			toX,
			toY,
			fromDirection: "left",
			toDirection: "left",
			pathData: buildRoutePath([
				[fromX, fromY],
				[loopLeft, fromY],
				[loopLeft, toY],
				[toX, toY],
			]),
		};
	}

	const leftToRight = fromInfo.centerX < toInfo.centerX;
	const fromX = leftToRight ? fromInfo.rightEdge : fromInfo.leftEdge;
	const toX = leftToRight ? toInfo.leftEdge : toInfo.rightEdge;

	return {
		fromX,
		fromY,
		toX,
		toY,
		fromDirection: leftToRight ? "right" : "left",
		toDirection: leftToRight ? "left" : "right",
		pathData: buildSideToSideRoute(fromX, fromY, toX, toY, leftToRight ? 1 : -1),
	};
}

function insertBehindTables(svg, element) {
	const firstTableGroup = svg.querySelector(".table-group");
	if (firstTableGroup) {
		svg.insertBefore(element, firstTableGroup);
	} else {
		svg.appendChild(element);
	}
}

function tagRelationshipElement(element, from, to, propertyName) {
	element.setAttribute("data-from", from);
	element.setAttribute("data-to", to);
	element.setAttribute("data-property", propertyName);
}

function drawRouteNotations(svg, route, relationship, from, to, propertyName) {
	const fromCrowsFoot = drawCrowsFootNotation(
		svg,
		route.fromX,
		route.fromY,
		route.fromDirection,
		relationship,
		true,
	);
	const toCrowsFoot = drawCrowsFootNotation(
		svg,
		route.toX,
		route.toY,
		route.toDirection,
		relationship,
		false,
	);
	tagRelationshipElement(fromCrowsFoot, from, to, propertyName);
	tagRelationshipElement(toCrowsFoot, from, to, propertyName);
	return [fromCrowsFoot, toCrowsFoot];
}
