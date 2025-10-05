"use client";
import React, { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
// @ts-expect-error: no type defs for these example modules
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
// @ts-expect-error: no type defs for these example modules
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import * as TWEEN from "@tweenjs/tween.js";

// --- Theme Colors (Black & White Grayscale) ---
const COLOR_TEXT_DARK = "#111111"; // Near Black
const COLOR_BG_LIGHT = "#FFFFFF"; // Pure White
const COLOR_ACCENT_GRAY = "#666666"; // Medium Gray

// Define the full set of scenes based on the PDF flow
type SceneState =
  | "intro"
  | "welcome"
  | "explaining"
  | "astronaut_intro"
  | "flaring_impact"
  | "repair_game"
  | "new_char_intro"
  | "quiz"
  | "final";

// Custom state for the satellite's condition
type SatelliteCondition = "ok" | "damaged" | "fixed";

export default function TalkingSunScene({
  onComplete,
}: {
  onComplete?: () => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [sceneState, setSceneState] = useState<SceneState>("intro");
  const [satelliteCondition, setSatelliteCondition] =
    useState<SatelliteCondition>("ok");
  const [userName, setUserName] = useState("");
  const [started, setStarted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [currentDialogue, setCurrentDialogue] = useState(""); // REF to store the selected female voice

  const girlVoiceRef = useRef<SpeechSynthesisVoice | null>(null); // --- Voice Selection Effect ---

  useEffect(() => {
    // Function to find and set the preferred voice
    const setVoice = () => {
      if (typeof window === "undefined" || !window.speechSynthesis.getVoices)
        return;
      const voices = window.speechSynthesis.getVoices(); // Prioritize common US/UK English female/child voices
      const preferredVoice = voices.find(
        (v) =>
          v.lang.startsWith("en") &&
          (v.name.includes("Female") ||
            v.name.includes("Girl") ||
            v.name.includes("Alice") ||
            v.name.includes("Zoe"))
      );
      if (preferredVoice) {
        girlVoiceRef.current = preferredVoice;
      } else {
        // Fallback: just use the first English female voice found
        const fallbackVoice = voices.find(
          (v) =>
            v.lang.startsWith("en") && v.name.toLowerCase().includes("female")
        );
        girlVoiceRef.current = fallbackVoice || null;
      }
    }; // Set initial voice and listen for when voices load (Chrome/Safari requirement)

    setVoice();
    window.speechSynthesis.onvoiceschanged = setVoice;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []); // Helper for browser speech synthesis

  const say = useCallback((text: string, onEnd?: () => void) => {
    if (typeof window === "undefined") return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.95; // Apply the pre-selected girl/female voice

    if (girlVoiceRef.current) {
      u.voice = girlVoiceRef.current;
    }
    u.onstart = () => setCurrentDialogue(text);
    u.onend = () => {
      setCurrentDialogue("");
      if (onEnd) onEnd();
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }, []); // Scene transition logic based on PDF flow

  const handleNextScene = useCallback(() => {
    window.speechSynthesis.cancel();

    switch (sceneState) {
      case "welcome":
        setSceneState("explaining");
        say(
          "I'm the Sun! I make storms, let's learn what space weather is.",
          () =>
            setTimeout(
              () => say("I can affect people on Earth and assets in space!"),
              5000
            )
        );
        break;
      case "explaining":
        setSceneState("astronaut_intro");
        setTimeout(
          () =>
            say(
              `Hi ${userName}, I am Astro. When the Sun gets angry, it affects my work on the space station. Let's see how.`
            ),
          1500
        );
        break;
      case "astronaut_intro":
        setSceneState("flaring_impact");
        setSatelliteCondition("damaged");
        say(
          "Flares go out from the angry Sun! When they reach satellites, they will be damaged."
        );
        break;
      case "flaring_impact":
        setSceneState("repair_game");
        say(
          `Let's help Astro fix the satellite, ${userName}! Can you help me fix what was damaged? Let's go!`
        );
        break;
      case "repair_game":
        setSceneState("quiz");
        setSatelliteCondition("fixed");
        say(
          `Good job ${userName}! Let's test our understanding with a quiz on space weather concepts!`
        );
        break;
      case "quiz":
        setSceneState("final");
        say(`Good bye ${userName}!`);
        if (onComplete) setTimeout(onComplete, 3000);
        break;
      default:
        console.log("No more scenes in the main flow.");
        break;
    }
  }, [sceneState, userName, onComplete, say]); // Main THREE.js Effect

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let sunObject: THREE.Object3D = new THREE.Object3D();
    let astronautObject: THREE.Object3D = new THREE.Object3D();
    let satelliteObject: THREE.Object3D = new THREE.Object3D();
    let earthGroup: THREE.Group;
    let controls: OrbitControls;
    let rafId: number; // FIX: Instantiate GLTFLoader here, inside the effect hook.
    const loader = new GLTFLoader();

    const width = container.clientWidth;
    const height = container.clientHeight; // --- Initialization ---

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);

    camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.set(0, 1.5, 6);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableRotate = false; // Background gradient (Black/Dark Gray Look)

    const bgGeo = new THREE.SphereGeometry(50, 32, 32);
    const bgMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
    const bg = new THREE.Mesh(bgGeo, bgMat);
    const gradientTexture = new THREE.CanvasTexture(makeGradientCanvas());
    bgMat.map = gradientTexture;
    scene.add(bg); // Sunlight (Pure White)

    const pointLight = new THREE.PointLight(0xffffff, 2.5, 30, 2);
    pointLight.position.set(0, 0, 0);
    scene.add(pointLight); // --- Object Loading and Setup --- // Solar bursts (Flares) - now gray

    const bursts: THREE.Mesh[] = [];
    const burstGroup = new THREE.Group();
    scene.add(burstGroup);

    function spawnBurst() {
      const geo = new THREE.SphereGeometry(0.06, 8, 8);
      const mat = new THREE.MeshBasicMaterial({ color: 0xaaaaaa }); // Light gray flares
      const m = new THREE.Mesh(geo, mat);
      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.2) * 1.5,
        (Math.random() - 0.5) * 2
      );
      dir.normalize();
      m.userData = { dir, speed: 0.03 + Math.random() * 0.04, life: 80 };
      m.position.copy(new THREE.Vector3(dir.x * 0.9, dir.y * 0.9, dir.z * 0.9)); // Smaller start to match smaller sun
      burstGroup.add(m);
      bursts.push(m);
    } // Earth, Satellite, and Astronaut Group

    earthGroup = new THREE.Group();
    earthGroup.position.set(5.5, -0.5, -1.0); // Start off-screen
    scene.add(earthGroup);

    const earthGeo = new THREE.SphereGeometry(0.9, 32, 32);
    const earthMat = new THREE.MeshStandardMaterial({ color: 0x444444 }); // Dark gray Earth
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthMesh.name = "Earth";
    earthGroup.add(earthMesh); // Satellite (Placeholder/Simple Model)

    const satGeo = new THREE.BoxGeometry(0.25, 0.12, 0.12);
    const satMat = new THREE.MeshStandardMaterial({ color: 0x888888 }); // Medium gray OK
    satelliteObject = new THREE.Mesh(satGeo, satMat);
    satelliteObject.position.set(0.4, 0.3, 0.0);
    earthGroup.add(satelliteObject); // Astronaut (Placeholder/Simple Model)

    const astroGeo = new THREE.CapsuleGeometry(0.1, 0.3, 4, 8);
    const astroMat = new THREE.MeshStandardMaterial({ color: 0xcccccc }); // Light gray suit
    astronautObject = new THREE.Mesh(astroGeo, astroMat);
    astronautObject.position.set(-0.2, 0.35, 0.3);
    astronautObject.visible = false; // Starts invisible
    earthGroup.add(astronautObject); // Load 3D sun model (fallback if missing)

    const SUN_SCALE = 1.0; // Smaller sun scale (as requested by user)
    loader.load(
      "/models/sun.glb",
      (gltf: any) => {
        sunObject = gltf.scene;
        sunObject.scale.set(SUN_SCALE, SUN_SCALE, SUN_SCALE); // Apply new smaller scale
        sunObject.traverse((c: any) => {
          if (c.isMesh) {
            c.castShadow = false;
            c.receiveShadow = false;
          }
        });
        sunObject.position.set(0, 0, 0);
        scene.add(sunObject);
      },
      undefined,
      () => {
        // Fallback Sun with happy face (Grayscale)
        const geo = new THREE.SphereGeometry(SUN_SCALE, 32, 32);
        const mat = new THREE.MeshStandardMaterial({
          emissive: new THREE.Color(0xdddddd), // Off-white
          emissiveIntensity: 1.0,
          metalness: 0.0,
          roughness: 0.6,
        });
        const sphere = new THREE.Mesh(geo, mat); // Simple cartoon face

        const faceZ = SUN_SCALE + 0.01;
        const eyeGeo = new THREE.CircleGeometry(0.08, 16);
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 }); // Black eyes
        const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
        leftEye.position.set(-0.25, 0.1, faceZ);
        const rightEye = leftEye.clone();
        rightEye.position.set(0.25, 0.1, faceZ);

        sphere.add(leftEye, rightEye);

        sunObject = sphere;
        scene.add(sphere);
      }
    ); // Helper: gradient background (Deep black/dark gray)

    function makeGradientCanvas() {
      const size = 512;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, "#000000"); // Pure Black
      grad.addColorStop(0.4, "#222222"); // Dark Gray
      grad.addColorStop(1, "#000000"); // Pure Black
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      return canvas;
    } // --- Animation Loop ---

    let frame = 0;
    const animate = (time: number) => {
      frame += 1;
      TWEEN.update(time); // **SMOOTHED ANIMATION:** Sun bounce/pulse effect (no rotation)

      if (sunObject) {
        // Reduced amplitude (0.05 -> 0.03) and speed (0.08 -> 0.05) for a much smoother pulse
        const bounceFactor = 0.03;
        const pulseSpeed = 0.05;
        const pulse = SUN_SCALE + Math.sin(frame * pulseSpeed) * bounceFactor;
        sunObject.scale.set(pulse, pulse, pulse);
      } // Animate flares when flaring_impact

      if (sceneState === "flaring_impact") {
        if (frame % 6 === 0) spawnBurst(); // Change sun color to "angry" (Dark Gray)
        if (sunObject.children.length === 0) {
          // Fallback sun
          (sunObject as THREE.Mesh).material = new THREE.MeshStandardMaterial({
            emissive: new THREE.Color(0x444444), // Angry Dark Gray
            emissiveIntensity: 1.2,
          });
        } // Animate damage effect on satellite (Darkest Gray)

        satelliteObject.rotation.z = Math.sin(frame * 0.1) * 0.1;
        (satelliteObject as THREE.Mesh).material =
          new THREE.MeshStandardMaterial({ color: 0x333333 }); // Damaged Dark Gray
      } else {
        satelliteObject.rotation.z = 0;
        if (satelliteCondition === "ok") {
          (satelliteObject as THREE.Mesh).material =
            new THREE.MeshStandardMaterial({ color: 0x888888 });
        } else if (satelliteCondition === "fixed") {
          // Fixed satellite is Light Gray
          (satelliteObject as THREE.Mesh).material =
            new THREE.MeshStandardMaterial({ color: 0xbbbbbb });
        }
      } // Animate bursts

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.position.addScaledVector(b.userData.dir, b.userData.speed);
        b.userData.life -= 1; // Check for impact with the Earth group

        if (b.position.distanceTo(earthGroup.position) < 0.9 + 0.2) {
          // Earth radius + a margin
          if (b.userData.life > 0) {
            b.userData.life = 0;
          }
        }

        if (b.userData.life < 0) {
          burstGroup.remove(b);
          bursts.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate(0); // --- Scene State Management (Tweens and Positioning) ---

    const resetCamera = () => {
      new TWEEN.Tween(camera.position)
        .to({ x: 0, y: 1.5, z: 6 }, 1500)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();
    };

    const focusOnEarth = () => {
      new TWEEN.Tween(camera.position)
        .to({ x: 1.5, y: 0.5, z: 2.5 }, 1500)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();
      controls.target.set(1.5, 0, -1.0);
    };

    if (sceneState === "welcome") {
      new TWEEN.Tween(earthGroup.position)
        .to({ x: 5.5, y: -0.5, z: -1.0 }, 1500)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();
      astronautObject.visible = false;
      resetCamera();
    } else if (sceneState === "explaining") {
      // Sun slides left and Earth slides in
      new TWEEN.Tween(sunObject.position)
        .to({ x: -2.0, y: 0, z: 0 }, 1500) // Adjusted X position to keep it in view better
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();
      new TWEEN.Tween(earthGroup.position)
        .to({ x: 2.5, y: -0.5, z: -1.0 }, 1500) // Adjusted Earth position
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();
      new TWEEN.Tween(sunObject.scale)
        .to({ x: SUN_SCALE, y: SUN_SCALE, z: SUN_SCALE }, 1500)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();
      resetCamera();
    } else if (sceneState === "astronaut_intro") {
      // Astronaut slides in from right, Earth is now the main focus
      astronautObject.visible = true;
      astronautObject.position.set(1.0, 0.35, 0.3); // Set the starting position

      new TWEEN.Tween(astronautObject.position)
        .to({ x: -0.2, y: 0.35, z: 0.3 }, 1000)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();
      focusOnEarth();
    } else if (sceneState === "flaring_impact") {
      focusOnEarth();
    } else if (sceneState === "repair_game") {
      focusOnEarth();
    } else if (sceneState === "final") {
      new TWEEN.Tween(sunObject.position)
        .to({ x: -2, y: 0, z: 0 }, 1500)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();
      new TWEEN.Tween(earthGroup.position)
        .to({ x: 2, y: -0.5, z: -1.0 }, 1500)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();
      new TWEEN.Tween(camera.position)
        .to({ x: 0, y: 1, z: 6 }, 1500)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();
    } // --- Cleanup and Resize ---

    function onResize() {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, [sceneState, satelliteCondition, say]); // Handle name input and first transition

  const startJourney = () => {
    if (!userName.trim()) return alert("Please enter your name, explorer!");
    setStarted(true);
    setSceneState("welcome");
    say(`Welcome to the space weather journey, ${userName}!`);
  };

  const openInspect = (title: string) => {
    setModalTitle(title);
    setModalOpen(true);
  }; // Function to simulate the interactive repair game completion

  const completeRepair = () => {
    setSatelliteCondition("fixed");
    setTimeout(() => {
      handleNextScene();
    }, 1500);
  }; // Helper to determine the text for the action button

  const getNextButtonText = () => {
    switch (sceneState) {
      case "intro":
        return "Start Journey";
      case "welcome":
        return "Start the Journey";
      case "flaring_impact":
        return "Next: Prepare for Repair";
      case "repair_game":
        return "Simulate Fix (Next Scene)";
      case "quiz":
        return "View Final Results";
      case "final":
        return "Restart Exploration";
      default:
        return "Continue";
    }
  };

  const handleActionButton = () => {
    if (sceneState === "intro") {
      startJourney();
    } else if (sceneState === "repair_game") {
      completeRepair();
    } else if (sceneState === "final") {
      setStarted(false);
      setUserName("");
      setSceneState("intro");
      setSatelliteCondition("ok");
    } else {
      handleNextScene();
    }
  }; // Helper to get the current scene's main narrative text

  const getSceneNarrative = () => {
    switch (sceneState) {
      case "intro":
        return "Welcome to the Space Weather Explorer! Enter your name to begin your learning adventure.";
      case "welcome":
        return `Hello ${userName}! I'm the Sun. I'll be your guide to space weather. I'm not just light and heat, I also make storms!`;
      case "explaining":
        return "Space weather can affect us all! Astronauts, farmers, and IT workers are just a few examples of people who feel my effects.";
      case "astronaut_intro":
        return `I'm Astro, working on the space station. When the Sun gets angry and sends flares, it can stop me from doing my work.`;
      case "flaring_impact":
        return "Solar flares are erupting from the Sun! When they reach satellites, they can cause critical damage and failures. Look out!";
      case "repair_game":
        return `Quick, ${userName}! The satellite is damaged. Drag and drop the parts to fix it! (Interactive Game Placeholder)`;
      case "quiz":
        return `Fantastic work! Let's solidify your knowledge with a quiz on Space Weather Concepts.`;
      case "final":
        return "You've completed your journey! Thanks for exploring space weather. Good bye!";
      default:
        return "Continue your space journey.";
    }
  };

  return (
    <div className="w-full min-h-screen !bg-black flex flex-col items-center py-8 relative">
            {/* Three.js Canvas Container */}
            <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" /> 
          {/* Main Content Wrapper (Above Canvas) */}     {" "}
      <div className="relative w-full max-w-5xl z-10 flex flex-col items-center h-[calc(100vh-64px)] justify-end p-4 md:p-8">
                {/* Landing Page: Name Input */}       {" "}
        {!started && sceneState === "intro" ? (
          <div className="w-full max-w-xl p-8 flex flex-col items-center rounded-3xl bg-white shadow-md space-y-5">
                       {" "}
            <h2 className="text-4xl font-semibold text-center text-black">
                      Space World — Welcome, Explorer!
            </h2>
                       {" "}
            <p className="text-lg leading-relaxe text-center text-black/50">
                      {getSceneNarrative()}
            </p>
                       {" "}
            <div className="flex gap-2 items-center justify-center">
                           {" "}
              <input
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Explorer name..."
                className="bg-white !border border-solid border-black rounded-xl text-black p-3 outline-none transition-all duration-200 ease-in-out w-[330px] "
              />
              <button
                onClick={startJourney}
                className="bg-black text-center text-white font-medium flex items-center gap-2 justify-center transition-all cursor-pointer duration-150 ease-linear hover:bg-black/90 p-3 w-[200px] rounded-xl"
              >
                Start Expedition{" "}
              </button>
                       {" "}
            </div>
                      <div className="absolute top-4 right-4">          </div> 
                 {" "}
          </div>
        ) : (
          /* Narrative / Controls Panel (Sleek Bottom Bar - Light) */
          <div className="flex flex-col items-center gap-y-3 mt-10">
             
            <div className="flex items-center gap-6 flex-row">
              <p className="text-base text-gray-900 bg-white p-3 rounded-xl w-max">
                    {getSceneNarrative()}
              </p>
            </div>
            {currentDialogue && (
              <div
                className={`text-gray-800 text-sm italic border-l-4 border-gray-500 pl-3 py-1 bg-gray-100/50 rounded`}
              >
                              <span className="font-semibold">NARRATING:</span>{" "}
                "{currentDialogue}"            {" "}
              </div>
            )}
            <div className="flex items-center flex-row gap-4 ">
              <button
                onClick={handleActionButton}
                className="bg-black p-3 rounded-lg w-max text-white font-medium cursor-pointer flex items-center gap-2 justify-center jsutify-center transition-all ease-in-out duration-200 hover:bg-black/90"
              >
                              {getNextButtonText()}           {" "}
              </button>

            {sceneState !== "final" && (
              <button
                onClick={() => say(getSceneNarrative())}
                className="bg-black p-3 disabled:cursor-not-allowed disabled:bg-black/30 rounded-lg w-max text-white font-medium cursor-pointer flex items-center gap-2 justify-center jsutify-center transition-all ease-in-out duration-200 hover:bg-black/90"
                disabled={!!currentDialogue}
              >
                                <span className="mr-2">🔊</span> Read Aloud    
                         {" "}
              </button>
            )}
                        {/* More Info Popups */}           {" "}
            <button
              onClick={() => openInspect("Space Weather — Real Data")}
                className="bg-black p-3 rounded-lg disabled:cursor-not-allowed disabled:bg-black/30 w-max text-white font-medium cursor-pointer flex items-center gap-2 justify-center jsutify-center transition-all ease-in-out duration-200 hover:bg-black/90"
            >
                            <span className="mr-1">💡</span> More Info          
               {" "}
            </button>
            </div>
             
          </div>
        )}
           {" "}
      </div>
            {/* Modal for "Popup for more info" */}     {" "}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
                   {" "}
          <div
            className="absolute inset-0 bg-black/90 backdrop-blur-sm"
            onClick={() => setModalOpen(false)}
          />
                   {" "}
          <div className="relative w-full max-w-3xl bg-white border border-gray-400 rounded-2xl p-6 z-10 text-gray-900 shadow-2xl shadow-gray-500/20">
                       {" "}
            <div className="flex items-center justify-between border-b border-gray-300 pb-3 mb-4">
                           {" "}
              <h4
                className="text-2xl font-bold"
                style={{ color: COLOR_TEXT_DARK }}
              >
                {modalTitle}
              </h4>
                           {" "}
              <button
                onClick={() => setModalOpen(false)}
                className="p-2 text-xl text-gray-500 hover:text-black transition-colors"
              >
                                ✕              {" "}
              </button>
                         {" "}
            </div>
                       {" "}
            <div className="mt-4 grid grid-cols-2 gap-6">
                           {" "}
              <div className="h-48 bg-gray-100 rounded-lg flex flex-col items-center justify-center p-4 border border-gray-300">
                               {" "}
                <p className="text-gray-700 font-semibold mb-2">
                  Solar Flare Data
                </p>
                               {" "}
                <p className="text-sm text-gray-500">
                  Real-time charts on X-Ray flux can be displayed here!
                </p>
                             {" "}
              </div>
                           {" "}
              <div className="h-48 bg-gray-100 rounded-lg flex flex-col items-center justify-center p-4 border border-gray-300">
                               {" "}
                <p className="text-gray-700 font-semibold mb-2">
                  Aurora Sightings
                </p>
                               {" "}
                <p className="text-sm text-gray-500">
                  Check out where the solar wind is creating Northern/Southern
                  lights.
                </p>
                             {" "}
              </div>
                         {" "}
            </div>
                       {" "}
            <p className="mt-6 text-sm text-gray-500">
                            This modal simulates the **Popup for more info**
              element, offering deeper scientific context.            {" "}
            </p>
                     {" "}
          </div>
                 {" "}
        </div>
      )}
         {" "}
    </div>
  );
}
