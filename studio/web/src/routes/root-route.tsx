import { createRootRoute, Link, Outlet } from "@tanstack/react-router";

export const rootRoute = createRootRoute({
	component: Outlet,
	notFoundComponent: () => (
		<main className="works">
			<h1>ページがありません</h1>
			<Link to="/">作品一覧へ</Link>
		</main>
	),
});
