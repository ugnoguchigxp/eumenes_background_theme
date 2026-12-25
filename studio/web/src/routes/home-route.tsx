import { createRoute } from "@tanstack/react-router";
import { WorksView } from "../views/works-view";
import { rootRoute } from "./root-route";

export const homeRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/",
	component: WorksView,
});
