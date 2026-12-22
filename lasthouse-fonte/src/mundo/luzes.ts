import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { TELA, SALA, JANELA } from '../config';
import type { PresetQualidade } from '../config';

// Luzes: o monitor é a luz principal (muda de cor com a tela), abajur quente, luar azul pela janela.

export class Luzes {
  lua: THREE.DirectionalLight;
  sol: THREE.DirectionalLight;
  monitorArea: THREE.RectAreaLight;
  monitorSpot: THREE.SpotLight;
  abajur: THREE.PointLight;
  abajurBaixo: THREE.SpotLight;
  hemi: THREE.HemisphereLight;
  corMonitor = new THREE.Color(0.45, 0.55, 0.75);
  brilhoMonitor = 0.4;
  abajurLigado = true;
  piscarAbajur = 0;
  amanhecer = 0;
  private cupula: THREE.MeshStandardMaterial | null = null;
  private lampada: THREE.MeshBasicMaterial | null = null;

  constructor(private cena: THREE.Scene, preset: PresetQualidade, posAbajur: THREE.Vector3) {
    RectAreaLightUniformsLib.init();

    this.hemi = new THREE.HemisphereLight(0x22304a, 0x0c0907, 0.22);
    cena.add(this.hemi);

    // luar entrando pela janela (vem do sul, de cima)
    this.lua = new THREE.DirectionalLight(0x9db4e6, 1.1);
    const dirLua = new THREE.Vector3(0.28, 0.52, 0.81).normalize();
    const centroJanela = new THREE.Vector3((JANELA.x0 + JANELA.x1) / 2, (JANELA.y0 + JANELA.y1) / 2, SALA.z1);
    // a sombra cobre a casa inteira (senão o luar atravessa o telhado dos outros cômodos)
    const centroCasa = new THREE.Vector3(-2.45, 1.2, -1.4);
    this.lua.position.copy(centroCasa).addScaledVector(dirLua, 16);
    this.lua.target.position.copy(centroCasa);
    this.lua.castShadow = true;
    this.lua.shadow.mapSize.set(preset.sombraLua ? preset.sombra : 512, preset.sombraLua ? preset.sombra : 512);
    const sc = this.lua.shadow.camera;
    sc.left = -6.8; sc.right = 6.8; sc.top = 6.2; sc.bottom = -6.2; sc.near = 6; sc.far = 28;
    this.lua.shadow.bias = -0.0006;
    this.lua.shadow.normalBias = 0.02;
    this.lua.shadow.radius = 3;
    this.lua.shadow.camera.layers.enable(1);
    cena.add(this.lua, this.lua.target);

    // sol do amanhecer (desligado até as 6:00)
    this.sol = new THREE.DirectionalLight(0xffa25a, 0);
    const dirSol = new THREE.Vector3(0.55, 0.18, 0.82).normalize();
    this.sol.position.copy(centroJanela).addScaledVector(dirSol, 12);
    this.sol.target.position.copy(centroJanela).addScaledVector(dirSol, -3);
    cena.add(this.sol, this.sol.target);

    // monitor: luz de área (reflexos suaves) + spot com sombra (a sombra do Pablo na parede)
    this.monitorArea = new THREE.RectAreaLight(0xffffff, 10, TELA.largura, TELA.altura);
    this.monitorArea.position.set(TELA.x, TELA.centroY, TELA.z + 0.01);
    this.monitorArea.lookAt(TELA.x, TELA.centroY, TELA.z + 5);
    cena.add(this.monitorArea);

    this.monitorSpot = new THREE.SpotLight(0xffffff, 3, 7, 1.15, 1.0, 2);
    this.monitorSpot.position.set(TELA.x, TELA.centroY, TELA.z + 0.03);
    this.monitorSpot.target.position.set(TELA.x, 0.9, 2.0);
    this.monitorSpot.castShadow = true;
    this.monitorSpot.shadow.mapSize.set(preset.sombra / 2, preset.sombra / 2);
    this.monitorSpot.shadow.bias = -0.0008;
    this.monitorSpot.shadow.normalBias = 0.015;
    this.monitorSpot.shadow.radius = 4;
    this.monitorSpot.shadow.camera.near = 0.05;
    this.monitorSpot.shadow.camera.far = 6;
    this.monitorSpot.shadow.camera.layers.enable(1);
    cena.add(this.monitorSpot, this.monitorSpot.target);

    // abajur
    this.abajur = new THREE.PointLight(0xffa860, 1.6, 6, 2);
    this.abajur.position.copy(posAbajur);
    // com sombra a luz do abajur não atravessa a parede para o banheiro; no médio e no alto a sombra
    // é refeita algumas vezes por segundo (mais leve), no ultra a cada quadro
    this.abajur.castShadow = preset.sombra >= 1024;
    this.abajur.shadow.autoUpdate = preset.sombra >= 2048 && preset.dprMax >= 2;
    this.abajur.shadow.mapSize.set(512, 512);
    this.abajur.shadow.bias = -0.002;
    this.abajur.shadow.radius = 3;
    this.abajur.shadow.camera.layers.enable(1);
    cena.add(this.abajur);
    this.abajurBaixo = new THREE.SpotLight(0xffb070, 2.2, 3, 1.05, 0.8, 2);
    this.abajurBaixo.position.copy(posAbajur).add(new THREE.Vector3(0, 0.05, 0));
    this.abajurBaixo.target.position.copy(posAbajur).add(new THREE.Vector3(0, -2, 0));
    this.abajurBaixo.castShadow = preset.sombra >= 1024;
    this.abajurBaixo.shadow.mapSize.set(512, 512);
    this.abajurBaixo.shadow.bias = -0.001;
    this.abajurBaixo.shadow.radius = 3;
    this.abajurBaixo.shadow.camera.near = 0.05;
    this.abajurBaixo.shadow.camera.layers.enable(1);
    cena.add(this.abajurBaixo, this.abajurBaixo.target);
  }

  ligarMateriaisAbajur(cupula: THREE.Mesh, lampada: THREE.Mesh): void {
    this.cupula = cupula.material as THREE.MeshStandardMaterial;
    this.cupula.emissive = new THREE.Color(0xffa860);
    this.lampada = lampada.material as THREE.MeshBasicMaterial;
  }

  // Ambiente para reflexos (PMREM) de um quarto escuro com a tela acesa e a janela azulada.
  criarAmbiente(renderer: THREE.WebGLRenderer): THREE.Texture {
    const pm = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    const sala = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.65, 3.6), new THREE.MeshBasicMaterial({ color: 0x0b0a09, side: THREE.BackSide }));
    sala.position.y = 1.32;
    env.add(sala);
    const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.8, 2.2) }));
    tela.position.set(TELA.x, TELA.centroY, TELA.z);
    env.add(tela);
    const jan = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.15), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.12, 0.22), side: THREE.DoubleSide }));
    jan.position.set(1.15, 1.5, 1.79);
    env.add(jan);
    const abj = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.8, 0.35) }));
    abj.position.set(0.9, 1.0, -1.53);
    env.add(abj);
    const rt = pm.fromScene(env, 0.02, 0.1, 20);
    pm.dispose();
    return rt.texture;
  }

  private tSombraAbajur = 0;
  atualizar(dt: number, tempo: number, reduzirFlashes: boolean): void {
    this.tSombraAbajur += dt;
    if (this.abajur.castShadow && !this.abajur.shadow.autoUpdate && this.tSombraAbajur > 0.16) {
      this.tSombraAbajur = 0;
      this.abajur.shadow.needsUpdate = true;
    }
    // monitor
    const lum = Math.max(0.05, this.brilhoMonitor);
    const fade = 1 - this.amanhecer * 0.6;
    this.monitorArea.color.copy(this.corMonitor);
    this.monitorArea.intensity = 26 * lum * fade;
    this.monitorSpot.color.copy(this.corMonitor);
    this.monitorSpot.intensity = 5.5 * lum * fade;

    // abajur (com tremida quando algo está errado)
    let fator = this.abajurLigado ? 1 : 0;
    if (this.piscarAbajur > 0 && this.abajurLigado) {
      this.piscarAbajur = Math.max(0, this.piscarAbajur - dt);
      const n = Math.sin(tempo * 47) * Math.sin(tempo * 13.3) * Math.sin(tempo * 5.1);
      fator *= reduzirFlashes ? 0.75 + 0.15 * n : (n > 0.1 ? 1 : 0.15);
    }
    this.abajur.intensity = 1.6 * fator;
    this.abajurBaixo.intensity = 2.4 * fator;
    if (this.cupula) this.cupula.emissiveIntensity = 0.55 * fator;
    if (this.lampada) this.lampada.color.setRGB(1.0 * fator + 0.05, 0.92 * fator + 0.04, 0.75 * fator + 0.03);

    // amanhecer
    const a = this.amanhecer;
    this.lua.intensity = 1.1 * (1 - a);
    this.sol.intensity = 2.6 * a;
    this.hemi.intensity = 0.22 + a * 0.9;
    this.hemi.color.setRGB(0.13 + a * 0.5, 0.19 + a * 0.38, 0.29 + a * 0.2);
    if (this.cena.fog instanceof THREE.FogExp2) {
      this.cena.fog.color.setRGB(0.02 + a * 0.55, 0.028 + a * 0.42, 0.045 + a * 0.32);
    }
  }
}
