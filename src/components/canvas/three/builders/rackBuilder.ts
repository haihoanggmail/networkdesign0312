import * as THREE from 'three';
import {
  DeviceAsset,
  DiagramNode,
  ServerRack
} from '../../../../types/infrastructure';
import { getAssetUHeight } from '../../../../utils/rackGeometry';
import {
  classifyTempRisk,
  computeRackThermalOverlayData,
  getSubDeviceThermalReading,
  RackThermalOverlayData,
  ThermalRiskLevel,
  thermalHeatToColor
} from '../../../../utils/rackAirflow';
import { resolveRackPhysicalDimensions } from '../../../../engineering';
import {
  DetailLodLevel,
  addContactShadow,
  addLockedVisualEffect,
  addSelectionRing,
  tagSelectableSubtree
} from './sharedPrimitives';

export function createRackThermalCurtainTexture(
  thermalData: RackThermalOverlayData,
  units: number
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const grad = ctx.createLinearGradient(0, canvas.height, 0, 0);
  const maxU = Math.max(1, units);

  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const u = Math.max(1, Math.min(maxU, Math.round(1 + t * (maxU - 1))));
    const reading = thermalData.unitReadings.find(r => r.u === u);
    const heatNorm = reading ? reading.heatNorm : 0.25;
    const zone = reading ? reading.zone : 'nominal';
    grad.addColorStop(t, thermalHeatToColor(heatNorm, zone));
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let u = 1; u <= maxU; u += 2) {
    const y = canvas.height * (1 - u / maxU);
    ctx.fillRect(0, y, canvas.width, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRackTempBadgeSprite(
  label: string,
  tempC: number,
  zone: ThermalRiskLevel
): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 68;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const badgeBg =
    zone === 'hot'
      ? 'rgba(153, 27, 27, 0.94)'
      : zone === 'warm'
      ? 'rgba(146, 64, 14, 0.94)'
      : zone === 'cool'
      ? 'rgba(12, 74, 110, 0.94)'
      : 'rgba(6, 78, 59, 0.94)';
  const accent =
    zone === 'hot'
      ? '#f87171'
      : zone === 'warm'
      ? '#fbbf24'
      : zone === 'cool'
      ? '#38bdf8'
      : '#34d399';

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = badgeBg;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(24, 34, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 18px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 12), 40, 24);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px monospace';
  ctx.fillText(`${tempC.toFixed(1)}°C`, 40, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const spriteMat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(0.86, 0.23, 1);
  sprite.renderOrder = 22;
  sprite.userData.excludeWireframe = true;
  sprite.userData.noShadow = true;
  return sprite;
}

/**
 * Builds a composite 3D Server Rack (wall-mounted 12U compact cabinet or full 42U Main Rack) with live U-mounted blades.
 */
export function buildRackGroup(
  node: DiagramNode,
  rack: ServerRack | undefined,
  assets: Record<string, DeviceAsset>,
  isSelected: boolean,
  isLocked: boolean,
  castShadow: boolean,
  shadowTex: THREE.Texture,
  lockBadgeTex?: THREE.Texture,
  isFloorplanWallMount = false,
  detailLevel: DetailLodLevel = 'high',
  showThermalHeatmap = true
): THREE.Group {
  const group = new THREE.Group();
  const isCollapsed = detailLevel === 'collapsed' || Boolean(node.customData?.collapsed);
  const isReducedDetail = isCollapsed || detailLevel === 'low';
  const effectiveLod: DetailLodLevel = isCollapsed ? 'collapsed' : detailLevel;
  group.userData.rackCollapsed = isCollapsed;
  group.userData.lodLevel = effectiveLod;
  const thermalData = computeRackThermalOverlayData(rack, assets, node);
  const peakZone = classifyTempRisk(thermalData.peakTempC);
  group.userData.thermalPeakTempC = thermalData.peakTempC;
  group.userData.thermalHasHardwareSensors = thermalData.hasHardwareSensors;

  const units = rack?.totalUnits || node.customData?.totalUnits || 42;
  const isSmallWallRack = isFloorplanWallMount && units <= 18;
  const rackH = isSmallWallRack
    ? Math.max(0.88, Math.min(1.22, (units / 12) * 0.98))
    : Math.max(1.8, Math.min(3.15, (units / 42) * 2.65));
  const physicalDims = resolveRackPhysicalDimensions({
    totalUnits: units,
    widthMm: rack?.widthMm ?? (isSmallWallRack ? 600 : 800),
    depthMm: rack?.depthMm ?? (isSmallWallRack ? 500 : 1000)
  });
  const rackW = isSmallWallRack
    ? Math.max(0.68, Number((physicalDims.widthMeters * 1.48).toFixed(3)))
    : Math.max(0.75, Number((physicalDims.widthMeters * 1.5).toFixed(3)));
  const rackD = isSmallWallRack
    ? Math.max(0.54, Number((physicalDims.depthMeters * 1.24).toFixed(3)))
    : Math.max(0.68, Number((physicalDims.depthMeters * 1.24).toFixed(3)));
  const baseElevationY = isSmallWallRack ? 0.88 : 0;

  const cabinetBody = new THREE.Group();
  cabinetBody.position.y = baseElevationY;
  group.add(cabinetBody);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.72
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.55,
    metalness: 0.65
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.3,
    metalness: 0.85
  });
  const blueHarnessMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.4,
    metalness: 0.35
  });

  if (isSmallWallRack) {
    const wallBracket = new THREE.Mesh(
      new THREE.BoxGeometry(rackW + 0.14, rackH + 0.12, 0.05),
      railMat
    );
    wallBracket.position.set(0, rackH / 2 + 0.04, -rackD / 2 - 0.02);
    cabinetBody.add(wallBracket);

    if (!isCollapsed) {
      const cableCuff = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.24, 0.22),
        blueHarnessMat
      );
      cableCuff.position.set(rackW / 2 + 0.05, rackH * 0.28, -0.05);
      cabinetBody.add(cableCuff);
    }
  } else {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.08, rackD), darkMetalMat);
    plinth.position.y = 0.06;
    cabinetBody.add(plinth);

    if (!isReducedDetail) {
      const footGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.05, 12);
      const fx = rackW * 0.42;
      const fz = rackD * 0.42;
      for (const [sx, sz] of [
        [-fx, -fz],
        [fx, -fz],
        [-fx, fz],
        [fx, fz]
      ]) {
        const foot = new THREE.Mesh(footGeo, railMat);
        foot.position.set(sx, 0.025, sz);
        cabinetBody.add(foot);
      }

      const fanMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.35,
        metalness: 0.78
      });
      for (const fanX of [-rackW * 0.22, rackW * 0.22]) {
        const fanRing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 18), fanMat);
        fanRing.position.set(fanX, rackH + 0.115, 0);
        cabinetBody.add(fanRing);
      }

      const verticalHarness = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, rackH * 0.86, 0.18),
        blueHarnessMat
      );
      verticalHarness.position.set(rackW / 2 + 0.04, rackH * 0.48, -0.14);
      cabinetBody.add(verticalHarness);
    }
  }

  const bottomPlate = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.06, rackD), frameMat);
  bottomPlate.position.y = 0.04;
  cabinetBody.add(bottomPlate);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.09, rackD), frameMat);
  canopy.position.y = rackH + 0.05;
  cabinetBody.add(canopy);

  const postGeo = new THREE.BoxGeometry(0.065, rackH, 0.065);
  for (const [px, pz] of [
    [-rackW / 2 + 0.035, -rackD / 2 + 0.035],
    [rackW / 2 - 0.035, -rackD / 2 + 0.035],
    [-rackW / 2 + 0.035, rackD / 2 - 0.035],
    [rackW / 2 - 0.035, rackD / 2 - 0.035]
  ]) {
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(px, rackH / 2 + 0.05, pz);
    cabinetBody.add(post);
  }

  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.08, rackH - 0.08, 0.04), darkMetalMat);
  backPanel.position.set(0, rackH / 2 + 0.05, -rackD / 2 + 0.03);
  cabinetBody.add(backPanel);

  if (!isReducedDetail) {
    const glassTrimMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.16
    });
    const frontGlass = new THREE.Mesh(
      new THREE.BoxGeometry(rackW - 0.18, rackH - 0.14, 0.02),
      glassTrimMat
    );
    frontGlass.position.set(0, rackH / 2 + 0.05, rackD / 2 - 0.03);
    cabinetBody.add(frontGlass);
  }

  if (!isCollapsed) {
    const railGeo = new THREE.BoxGeometry(0.035, rackH - 0.12, 0.035);
    for (const rx of [-rackW / 2 + 0.11, rackW / 2 - 0.11]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(rx, rackH / 2 + 0.05, rackD / 2 - 0.11);
      cabinetBody.add(rail);
    }
  }

  const usableH = rackH - 0.16;
  const uStep = usableH / units;
  const frontSlots = rack?.slots || {};
  const rearSlots = rack?.rearSlots || {};
  const hasRearSlots = Object.keys(rearSlots).length > 0;
  const sharedCollapsedLedMat = isCollapsed
    ? null
    : new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 0.9,
        roughness: 0.3
      });

  const addSideBlades = (sideMap: Record<string, string>, side: 'front' | 'rear') => {
    for (const [uStr, assetId] of Object.entries(sideMap)) {
      const startU = parseInt(uStr, 10);
      const asset = assets[assetId];
      if (!asset || Number.isNaN(startU)) continue;
      const uH = getAssetUHeight(asset);
      const bladeH = Math.max(0.038, uH * uStep * 0.88);
      const bladeY = 0.1 + (startU - 1 + uH / 2) * uStep;

      const bladeColor =
        asset.category === 'ups'
          ? 0xd97706
          : asset.category === 'switch' || asset.category === 'core_switch'
          ? 0x0284c7
          : asset.category === 'router' || asset.category === 'firewall'
          ? 0x0ea5e9
          : asset.category === 'patch_panel' || asset.category === 'odf'
          ? 0x64748b
          : 0x334155;

      const bladeDepth = hasRearSlots
        ? rackD * (isCollapsed ? 0.34 : 0.38)
        : rackD * (isCollapsed ? 0.58 : 0.68);
      const bladeZ =
        side === 'rear'
          ? -rackD * 0.2
          : hasRearSlots
          ? rackD * 0.16
          : 0.02;

      const bladeMat = new THREE.MeshStandardMaterial({
        color: bladeColor,
        roughness: isCollapsed ? 0.52 : 0.36,
        metalness: isCollapsed ? 0.3 : 0.58
      });
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(rackW - 0.22, bladeH, bladeDepth),
        bladeMat
      );
      const bladeThermal = getSubDeviceThermalReading(thermalData, startU, uH);
      blade.position.set(0, bladeY, bladeZ);
      blade.name = isCollapsed ? 'subdevice_proxy_lod' : 'subdevice_blade';
      blade.userData.subDeviceLod = effectiveLod;
      blade.userData.subDeviceAssetId = asset.id;
      blade.userData.subDeviceRackId = rack?.id || node.id;
      blade.userData.subDeviceStartU = startU;
      blade.userData.subDeviceUHeight = uH;
      blade.userData.subDeviceSide = side;
      blade.userData.subDeviceTempC = bladeThermal.tempC;
      blade.userData.subDeviceZone = bladeThermal.zone;
      blade.userData.subDeviceHeatBtu = Math.round((asset.powerWatts || 0) * 3.41214);
      cabinetBody.add(blade);

      if (!isReducedDetail && sharedCollapsedLedMat && side === 'front') {
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, Math.min(0.022, bladeH * 0.42), 0.02),
          sharedCollapsedLedMat
        );
        led.position.set(-rackW * 0.28, bladeY, rackD * 0.36);
        led.name = 'subdevice_led';
        cabinetBody.add(led);
      }
    }
  };

  addSideBlades(frontSlots, 'front');
  if (hasRearSlots) {
    addSideBlades(rearSlots, 'rear');
  }

  const shouldRenderNodeThermal =
    showThermalHeatmap && node.customData?.showThermalOverlay !== false;
  if (shouldRenderNodeThermal) {
    const thermalGroup = new THREE.Group();
    thermalGroup.name = 'thermal_heatmap_overlay';
    thermalGroup.userData.excludeWireframe = true;
    thermalGroup.userData.noShadow = true;
    thermalGroup.userData.sensorCount = thermalData.sensors.length;
    thermalGroup.userData.peakTempC = thermalData.peakTempC;

    const curtainTex = createRackThermalCurtainTexture(thermalData, units);
    const curtainMat = new THREE.MeshBasicMaterial({
      ...(curtainTex ? { map: curtainTex } : {}),
      color: curtainTex ? 0xffffff : peakZone === 'hot' ? 0xef4444 : 0x0ea5e9,
      transparent: true,
      opacity: isCollapsed ? 0.26 : 0.32,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const rightCurtain = new THREE.Mesh(
      new THREE.PlaneGeometry(rackD * 0.88, usableH),
      curtainMat
    );
    rightCurtain.rotation.y = Math.PI / 2;
    rightCurtain.position.set(rackW / 2 + 0.045, 0.1 + usableH / 2, 0);
    rightCurtain.name = 'thermal_curtain_right';
    rightCurtain.userData.excludeWireframe = true;
    rightCurtain.userData.noShadow = true;
    thermalGroup.add(rightCurtain);

    if (!isCollapsed) {
      const frontCurtain = new THREE.Mesh(
        new THREE.PlaneGeometry(rackW - 0.16, usableH),
        curtainMat
      );
      frontCurtain.position.set(0, 0.1 + usableH / 2, rackD / 2 + 0.032);
      frontCurtain.name = 'thermal_curtain_front';
      frontCurtain.userData.excludeWireframe = true;
      frontCurtain.userData.noShadow = true;
      thermalGroup.add(frontCurtain);

      thermalData.sensors.forEach((sensor, idx) => {
        const uVal = sensor.u ?? Math.round((idx + 0.5) * (units / Math.max(1, thermalData.sensors.length)));
        const clampedU = Math.max(1, Math.min(units, uVal));
        const probeY = 0.1 + (clampedU - 0.5) * uStep;
        const probeColor =
          sensor.status === 'hot'
            ? 0xef4444
            : sensor.status === 'warm'
            ? 0xf59e0b
            : sensor.status === 'cool'
            ? 0x0ea5e9
            : 0x10b981;

        const probeMat = new THREE.MeshStandardMaterial({
          color: probeColor,
          emissive: probeColor,
          emissiveIntensity: 0.75,
          roughness: 0.25
        });
        const probeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), probeMat);
        probeSphere.position.set(rackW / 2 + 0.075, probeY, idx % 2 === 0 ? 0.16 : -0.16);
        probeSphere.name = 'thermal_sensor_probe';
        probeSphere.userData.excludeWireframe = true;
        probeSphere.userData.noShadow = true;
        thermalGroup.add(probeSphere);

        const badge = createRackTempBadgeSprite(sensor.label, sensor.temperatureC, sensor.status);
        if (badge) {
          badge.position.set(rackW / 2 + 0.56, probeY, idx % 2 === 0 ? 0.16 : -0.16);
          badge.name = 'thermal_sensor_sprite';
          thermalGroup.add(badge);
        }
      });
    } else {
      const peakSprite = createRackTempBadgeSprite('Đỉnh nhiệt', thermalData.peakTempC, peakZone);
      if (peakSprite) {
        peakSprite.position.set(0, rackH + 0.34, 0);
        peakSprite.name = 'thermal_collapsed_peak_sprite';
        thermalGroup.add(peakSprite);
      }
    }

    cabinetBody.add(thermalGroup);
  }

  if (!isSmallWallRack) {
    addContactShadow(group, rackW, rackD, shadowTex);
  }
  const totalBoxH = baseElevationY + rackH + 0.12;
  if (isLocked) {
    addLockedVisualEffect(group, 0.92, rackW, totalBoxH, rackD, lockBadgeTex);
  }
  if (isSelected) {
    addSelectionRing(group, 0.92, isLocked);
  }

  tagSelectableSubtree(group, 'rack', rack?.id || node.id, node.id, rack?.name || node.label, castShadow);
  return group;
}
