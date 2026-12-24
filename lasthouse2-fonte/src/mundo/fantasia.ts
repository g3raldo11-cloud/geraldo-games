import * as THREE from 'three';
import { texturaCanvas } from './recursos';

// A fantasia do BENNET guardada no guarda-roupa: jaqueta vermelha e preta no cabide
// e a máscara branca com o mesmo sorriso de dentes. Fica de frente para as portas (+X).

function jaqueta(mat: THREE.Material): THREE.Mesh {
  // tubo achatado com ombros caídos, gola e barra
  const g = new THREE.CylinderGeometry(0.2, 0.215, 0.66, 40, 14, true);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (y + 0.33) / 0.66; // 0 barra, 1 ombro
    const ombro = THREE.MathUtils.smoothstep(t, 0.8, 1.0);
    const ang = Math.atan2(z, x);
    const lateral = Math.abs(Math.cos(ang));
    let nx = x * (1 - ombro * 0.55 * (1 - lateral) - ombro * 0.12);
    let nz = z * 0.36 * (1 - ombro * 0.4);
    const ny = y - ombro * lateral * 0.05;
    // dobras de pano
    const dobra = Math.sin(ang * 9 + y * 6) * 0.006 * (1 - t);
    nx += Math.cos(ang) * dobra;
    nz += Math.sin(ang) * dobra;
    p.setXYZ(i, nx, ny, nz);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

function manga(mat: THREE.Material, lado: number): THREE.Mesh {
  const curva = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, lado * 0.17), new THREE.Vector3(0.01, -0.12, lado * 0.235),
    new THREE.Vector3(0.025, -0.36, lado * 0.25), new THREE.Vector3(0.04, -0.58, lado * 0.225),
  ]);
  const g = new THREE.TubeGeometry(curva, 24, 0.055, 14, false);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * 0.75);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

export function montarFantasia(interior: THREE.Group): THREE.Group {
  const grupo = new THREE.Group();
  interior.add(grupo);
  const mMetal = new THREE.MeshStandardMaterial({ color: 0x8c8c90, metalness: 1, roughness: 0.42 });
  // cabide
  const gancho = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.004, 8, 20, Math.PI * 1.4), mMetal);
  gancho.rotation.set(0, Math.PI / 2, Math.PI * 0.3);
  gancho.position.y = 0.012;
  const ombros = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.6 }));
  ombros.rotation.x = Math.PI / 2;
  ombros.position.y = -0.04;
  grupo.add(gancho, ombros);

  // tecido vermelho com faixas pretas e "BENNET" nas costas/peito
  const tex = texturaCanvas(512, 512, (c) => {
    c.fillStyle = '#7a1410'; c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#111'; c.fillRect(0, 0, 512, 40); c.fillRect(0, 470, 512, 42);
    c.fillRect(120, 0, 26, 512); c.fillRect(366, 0, 26, 512);
    c.fillStyle = '#f2efe8'; c.font = 'bold 54px "Courier New", monospace';
    c.save(); c.translate(256, 250); c.fillText('BENNET', -110, 0); c.restore();
    c.font = 'bold 22px "Courier New", monospace'; c.fillText('desde 2017', 186, 290);
    for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; c.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
  });
  tex.wrapS = THREE.RepeatWrapping;
  const mTecido = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, side: THREE.DoubleSide });
  const corpo = jaqueta(mTecido);
  corpo.position.y = -0.38;
  corpo.rotation.y = Math.PI / 2 + Math.PI; // texto para fora (+X)
  grupo.add(corpo);
  const mPreto = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.85 });
  grupo.add(manga(mPreto, 1), manga(mPreto, -1));
  // gola
  const gola = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 8, 24), mPreto);
  gola.rotation.x = Math.PI / 2;
  gola.scale.set(1, 1.5, 1);
  gola.position.set(0, -0.06, 0);
  grupo.add(gola);

  // máscara do sorriso pendurada no gancho, sobre o peito
  const rosto = texturaCanvas(512, 512, (c) => {
    c.fillStyle = '#ece6da'; c.fillRect(0, 0, 512, 512);
    const g = c.createRadialGradient(256, 230, 60, 256, 256, 300);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,40,30,0.35)');
    c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#050505';
    for (const x of [176, 336]) { c.beginPath(); c.ellipse(x, 200, 44, 30, 0, 0, Math.PI * 2); c.fill(); }
    // sorriso enorme de dentes
    c.beginPath();
    c.moveTo(96, 300); c.quadraticCurveTo(256, 470, 416, 300); c.quadraticCurveTo(256, 380, 96, 300);
    c.fillStyle = '#2a0606'; c.fill();
    c.fillStyle = '#efe6c8';
    for (let i = 0; i < 16; i++) {
      const t = i / 15, x = 110 + t * 292;
      const yTopo = 300 + Math.sin(t * Math.PI) * 52;
      c.beginPath(); c.moveTo(x - 9, yTopo); c.lineTo(x + 9, yTopo); c.lineTo(x, yTopo + 26 + Math.sin(t * Math.PI) * 10); c.fill();
    }
    c.strokeStyle = '#6d1a12'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(96, 300); c.quadraticCurveTo(256, 470, 416, 300); c.stroke();
    for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(110,20,15,${Math.random() * 0.25})`; c.fillRect(150 + Math.random() * 220, 330 + Math.random() * 120, 3, 8 + Math.random() * 20); }
  });
  const gMasc = new THREE.SphereGeometry(0.1, 32, 24, -Math.PI / 2, Math.PI, 0, Math.PI);
  gMasc.scale(0.82, 1.18, 0.55);
  const mascara = new THREE.Mesh(gMasc, new THREE.MeshStandardMaterial({ map: rosto, roughness: 0.45, side: THREE.DoubleSide }));
  mascara.rotation.y = Math.PI / 2;
  mascara.position.set(0.075, -0.24, 0);
  mascara.rotation.z = 0.08;
  grupo.add(mascara);
  const elastico = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.002, 6, 30), mPreto);
  elastico.rotation.y = Math.PI / 2;
  elastico.position.set(0.04, -0.16, 0);
  grupo.add(elastico);
  return grupo;
}
