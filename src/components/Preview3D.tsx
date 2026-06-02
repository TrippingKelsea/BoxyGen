import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { BoxModel, Panel, Point } from "../model/types";
import { resolveDimensions } from "../geometry/panels";

type Props = {
  model: BoxModel;
  panels: Panel[];
};

export function Preview3D({ model, panels }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mountRef.current) return;
    const mount = mountRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf7f8fa);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(35, mount.clientWidth / mount.clientHeight, 1, 3000);
    const dims = resolveDimensions(model);
    const maxDim = Math.max(dims.outerWidth, dims.outerHeight, dims.outerDepth);
    camera.position.set(maxDim * 0.9, maxDim * 0.7, maxDim * 1.1);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, dims.outerHeight / 2, 0);
    controls.enableDamping = true;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(200, 400, 300);
    scene.add(key);
    scene.add(new THREE.AxesHelper(Math.min(120, maxDim / 2)));

    buildAssembly(scene, model, panels);

    const resizeObserver = new ResizeObserver(() => {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    });
    resizeObserver.observe(mount);

    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [model, panels]);

  return (
    <div className="preview3d">
      <div className="pane-title floating">
        <h2>3D Preview</h2>
        <span>{model.width} x {model.height} x {model.depth}mm</span>
      </div>
      <div ref={mountRef} className="three-mount" />
    </div>
  );
}

function buildAssembly(scene: THREE.Scene, model: BoxModel, panels: Panel[]) {
  const dims = resolveDimensions(model);
  const t = model.materialThickness;
  const material = new THREE.MeshPhysicalMaterial({
    color: 0x9bd8ff,
    transparent: true,
    opacity: 0.42,
    roughness: 0.18,
    metalness: 0,
    transmission: 0.25,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x31546a, transparent: true, opacity: 0.55 });

  const addPanel = (panel: Panel, position: THREE.Vector3, rotation: THREE.Euler) => {
    const insetSideTabs =
      model.jointMode === "finger" && (panel.role === "front" || panel.role === "back" || panel.role === "left" || panel.role === "right")
        ? model.materialThickness
        : 0;
    const geometry = extrudePanelGeometry(panel, insetSideTabs, panel.role !== "bottom");
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    mesh.rotation.copy(rotation);
    scene.add(mesh);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), edgeMaterial);
    edges.position.copy(position);
    edges.rotation.copy(rotation);
    scene.add(edges);

    if (panel.role === "bottom") {
      addBottomCutoutGuides(scene, panel, position, rotation);
    }
  };

  const addRectPanel = (size: [number, number, number], position: [number, number, number]) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    scene.add(mesh);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), edgeMaterial);
    edges.position.copy(mesh.position);
    scene.add(edges);
  };

  const byRole = new Map(panels.map((panel) => [panel.role, panel]));
  const bottom = panels.find((panel) => panel.role === "bottom");
  const front = panels.find((panel) => panel.role === "front");
  const back = panels.find((panel) => panel.role === "back");
  const left = panels.find((panel) => panel.role === "left");
  const right = panels.find((panel) => panel.role === "right");
  const top = byRole.get("top");

  if (bottom) addPanel(bottom, new THREE.Vector3(0, t / 2, 0), new THREE.Euler(-Math.PI / 2, 0, 0));
  if (front) addPanel(front, new THREE.Vector3(0, t + front.height / 2, -dims.outerDepth / 2 + t / 2), new THREE.Euler(0, 0, 0));
  if (back) addPanel(back, new THREE.Vector3(0, t + back.height / 2, dims.outerDepth / 2 - t / 2), new THREE.Euler(0, Math.PI, 0));
  if (left) addPanel(left, new THREE.Vector3(-dims.outerWidth / 2 + t / 2, t + left.height / 2, 0), new THREE.Euler(0, Math.PI / 2, 0));
  if (right) addPanel(right, new THREE.Vector3(dims.outerWidth / 2 - t / 2, t + right.height / 2, 0), new THREE.Euler(0, -Math.PI / 2, 0));
  if (top) addPanel(top, new THREE.Vector3(0, dims.outerHeight - t / 2, 0), new THREE.Euler(Math.PI / 2, 0, 0));

  panels
    .filter((panel) => panel.role === "partition")
    .forEach((panel) => {
      const orientation = panel.meta?.orientation;
      const position = panel.meta?.position ?? 0;
      const height = panel.meta?.height ?? panel.height;
      if (orientation === "widthwise") {
        addPanel(panel, new THREE.Vector3(-dims.innerWidth / 2 + position, height / 2 + t, 0), new THREE.Euler(0, Math.PI / 2, 0));
      } else {
        addPanel(panel, new THREE.Vector3(0, height / 2 + t, -dims.innerDepth / 2 + position), new THREE.Euler(0, 0, 0));
      }
    });

  if (panels.length === 0) {
    addRectPanel([dims.outerWidth, t, dims.outerDepth], [0, t / 2, 0]);
  }
}

function extrudePanelGeometry(panel: Panel, insetSideTabs = 0, includeCutouts = true) {
  const shape = pathToShape(panel.outline, panel.width, panel.height, insetSideTabs);
  const bounds = panelBounds(panel.outline);

  if (includeCutouts) {
    panel.cutouts.forEach((cutout) => {
      const cutBounds = panelBounds(cutout);
      const isInternal = cutBounds.minX >= bounds.minX && cutBounds.maxX <= bounds.maxX && cutBounds.minY >= bounds.minY && cutBounds.maxY <= bounds.maxY;
      if (isInternal) shape.holes.push(pathToPath(cutout, panel.width, panel.height, insetSideTabs));
    });
  }

  const geometry = new THREE.ExtrudeGeometry(shape, { depth: panel.thickness, bevelEnabled: false });
  geometry.translate(-panel.width / 2, -panel.height / 2, -panel.thickness / 2);
  return geometry;
}

function addBottomCutoutGuides(scene: THREE.Scene, panel: Panel, position: THREE.Vector3, rotation: THREE.Euler) {
  const guideMaterial = new THREE.LineBasicMaterial({ color: 0x0f5c8f, transparent: true, opacity: 0.9 });
  panel.cutouts.forEach((cutout) => {
    const points = cutout.map((point) => new THREE.Vector3(point.x - panel.width / 2, panel.height - point.y - panel.height / 2, panel.thickness / 2 + 0.12));
    if (points.length > 0) points.push(points[0].clone());
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), guideMaterial);
    line.position.copy(position);
    line.rotation.copy(rotation);
    scene.add(line);
  });
}

function pathToShape(points: Point[], panelWidth: number, panelHeight: number, insetSideTabs: number) {
  const shape = new THREE.Shape();
  points.forEach((point, index) => {
    const x = mapPreviewX(point.x, panelWidth, insetSideTabs);
    const y = panelHeight - point.y;
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  return shape;
}

function pathToPath(points: Point[], panelWidth: number, panelHeight: number, insetSideTabs: number) {
  const path = new THREE.Path();
  points.forEach((point, index) => {
    const x = mapPreviewX(point.x, panelWidth, insetSideTabs);
    const y = panelHeight - point.y;
    if (index === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  });
  path.closePath();
  return path;
}

function mapPreviewX(x: number, panelWidth: number, insetSideTabs: number) {
  return x;
}

function panelBounds(points: Point[]) {
  return points.reduce(
    (bounds, point) => ({
      minX: Math.min(bounds.minX, point.x),
      minY: Math.min(bounds.minY, point.y),
      maxX: Math.max(bounds.maxX, point.x),
      maxY: Math.max(bounds.maxY, point.y),
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
  );
}
