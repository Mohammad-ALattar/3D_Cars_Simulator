'use client';

import { useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Box3, Spherical, Vector3, type Object3D, type PointLight } from 'three';

import { cameraPreset } from '@/features/configurator/engine/params';
import { type ViewerExtension } from '@/features/configurator/engine/Viewer';
import { useConfiguratorStore } from '@/features/configurator/state/context';
import { VEHICLES } from '@/features/vehicles';

import { createHeroStore, HeroStoreContext, NO_FX, useHeroStore, type HeroFx } from './hero-store';
import { createHeroPaintExtension, type HeroPaintExtension } from './paint-fx';

/**
 * Marketing-hero scene (Phase 3). Everything here lives outside the configurator engine and plugs
 * into the Viewer through its extension props (paint shader extension, model callback, external
 * camera, extra scene objects). Must be rendered inside a <ConfiguratorProvider>.
 */
export function HeroProvider({ fx = NO_FX, children }: { fx?: HeroFx; children: ReactNode }) {
  const [store] = useState(() => createHeroStore(fx));
  return <HeroStoreContext.Provider value={store}>{children}</HeroStoreContext.Provider>;
}

/** Viewer props for the hero: spread them onto <Viewer>. Stable across renders. */
export function useHeroViewer(): ViewerExtension {
  const hero = useHeroStore();
  const configurator = useConfiguratorStore();
  const [paint] = useState(createHeroPaintExtension);

  const onModel = useCallback(
    (root: Object3D) => {
      const vehicle = VEHICLES[configurator.getState().config.vehicle];
      const box = new Box3().setFromObject(root);
      const [fx, , fz] = vehicle.forward;
      const ends = [box.min.x * fx + box.min.z * fz, box.max.x * fx + box.max.z * fz];
      hero.getState().setModel({
        vehicle,
        center: box.getCenter(new Vector3()).toArray(),
        size: box.getSize(new Vector3()).toArray(),
        along: [Math.min(...ends), Math.max(...ends)],
      });
    },
    [hero, configurator],
  );

  const [children] = useState(() => (
    <>
      <HeroCamera />
      <HeroCabinLight />
      <HeroFxBridge paint={paint} />
    </>
  ));

  return { paintExtension: paint.extension, onModel, externalCamera: true, children };
}

const OFFSET = new Vector3();
const TARGET = new Vector3();
const SPHERICAL = new Spherical();

/** Overview preset (same framing rules as the configurator) plus the hero's orbit offsets. */
function HeroCamera() {
  const hero = useHeroStore();
  const camera = useThree((s) => s.camera);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const apply = () => {
      const { model, fx } = hero.getState();
      if (!model) return;
      const { position, target } = cameraPreset(
        'overview',
        { center: model.center, size: model.size },
        model.vehicle.forward,
        width / Math.max(1, height),
      );
      TARGET.set(...target);
      SPHERICAL.setFromVector3(OFFSET.set(...position).sub(TARGET));
      SPHERICAL.theta += fx.orbit.azimuth;
      SPHERICAL.phi = Math.min(Math.PI * 0.49, Math.max(0.05, SPHERICAL.phi + fx.orbit.polar));
      SPHERICAL.radius *= fx.orbit.zoom;
      camera.position.setFromSpherical(SPHERICAL).add(TARGET);
      camera.lookAt(TARGET);
      invalidate();
    };
    apply();
    return hero.subscribe(apply);
  }, [hero, camera, width, height, invalidate]);

  return null;
}

/** Candela at fx.cabin = 1. */
const CABIN_MAX = 1.6;

/**
 * Short-range light at the cabin centre so the interior reads through clear glass while the tint
 * darkens. Body panels face away from it, so only the interior is lit. Mounted from the start
 * (fixed light count: no recompile when it turns on).
 */
function HeroCabinLight() {
  const hero = useHeroStore();
  const light = useRef<PointLight>(null);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const apply = () => {
      const { model, fx } = hero.getState();
      const l = light.current;
      if (!l) return;
      l.intensity = fx.cabin * CABIN_MAX;
      if (model) {
        const [cx, cy, cz] = model.center;
        l.position.set(cx, cy + model.size[1] * 0.12, cz);
        l.distance = Math.max(1, model.size[1] * 1.4);
      }
      invalidate();
    };
    apply();
    return hero.subscribe(apply);
  }, [hero, invalidate]);

  return <pointLight ref={light} intensity={0} decay={2} color="#fff4e6" />;
}

/** Hero store + configuration → the paint extension's uniforms. */
function HeroFxBridge({ paint }: { paint: HeroPaintExtension }) {
  const hero = useHeroStore();
  const configurator = useConfiguratorStore();
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const apply = () => {
      const { fx, model } = hero.getState();
      paint.apply(fx, model, configurator.getState().config);
      invalidate();
    };
    apply();
    const offHero = hero.subscribe(apply);
    const offConfig = configurator.subscribe((s) => s.config, apply);
    return () => {
      offHero();
      offConfig();
    };
  }, [hero, configurator, paint, invalidate]);

  return null;
}
