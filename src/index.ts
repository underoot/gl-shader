class ShaderElement extends HTMLElement {
  private static vertexShaderSource = `#version 300 es
    in vec4 a_position;
    void main() {
      gl_Position = a_position;
    }
  `;

  private shadow: ShadowRoot;
  private canvas: HTMLCanvasElement;

  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vertexShader: WebGLShader;
  private fragShader: WebGLShader;

  private resolutionLocation: WebGLUniformLocation;
  private timeLocation: WebGLUniformLocation;
  private mouseLocation: WebGLUniformLocation;

  private time = 0;
  private mouseX = 0;
  private mouseY = 0;

  private width: number = 0;
  private height: number = 0;

  static get observedAttributes() {
    return ["src", "width", "height"];
  }

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: "open" });
    (this.shadow.host as HTMLElement).style.display = "block";

    this.setupCanvas();
  }

  private draw(t: number) {
    this.time = t / 1000;
    if (!this.program) {
      return;
    }

    this.gl.clearColor(0, 0, 0, 0);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);

    this.gl.useProgram(this.program);

    const positionBuffer = this.gl.createBuffer();
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer);

    const positions = new Float32Array([
      -1.0, -1.0, 1.0, -1.0, -1.0, 1.0, 1.0, 1.0,
    ]);

    this.gl.bufferData(this.gl.ARRAY_BUFFER, positions, this.gl.STATIC_DRAW);

    const positionLocation = this.gl.getAttribLocation(
      this.program,
      "a_position"
    );

    this.gl.enableVertexAttribArray(positionLocation);
    this.gl.vertexAttribPointer(
      positionLocation,
      2,
      this.gl.FLOAT,
      false,
      0,
      0
    );

    this.gl.uniform2f(
      this.resolutionLocation,
      this.canvas.width,
      this.canvas.height
    );

    this.gl.uniform1f(this.timeLocation, this.time);
    this.gl.uniform2f(this.mouseLocation, this.mouseX, this.mouseY);

    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);

    requestAnimationFrame((t: DOMHighResTimeStamp) => this.draw(t));
  }

  private setupCanvas() {
    const canvas = document.createElement("canvas");
    canvas.width = this.width;
    canvas.height = this.height;
    canvas.style.display = "block";

    this.canvas = canvas;
    this.gl = canvas.getContext("webgl2") as WebGL2RenderingContext;

    this.shadow.appendChild(canvas);

    window.addEventListener("resize", () => this.resize());
    canvas.addEventListener("mousemove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = devicePixelRatio;
      this.mouseX = (e.clientX - rect.left) * dpr;
      this.mouseY = this.canvas.height - (e.clientY - rect.top) * dpr;
    });
    requestAnimationFrame((t) => this.draw(t));
  }

  private setupContext() {
    const vertexShader = this.gl.createShader(this.gl.VERTEX_SHADER);
    const fragmentShader = this.gl.createShader(this.gl.FRAGMENT_SHADER);

    if (!vertexShader) {
      throw new Error("Failed to create vertex shader");
    }

    if (!fragmentShader) {
      throw new Error("Failed to create fragment shader");
    }

    const program = this.gl.createProgram();

    if (!program) {
      throw new Error("Failed to create program");
    }

    this.vertexShader = vertexShader;
    this.fragShader = fragmentShader;
    this.program = program;

    this.gl.shaderSource(vertexShader, ShaderElement.vertexShaderSource);
    this.gl.compileShader(vertexShader);

    if (!this.gl.getShaderParameter(vertexShader, this.gl.COMPILE_STATUS)) {
      throw new Error(
        "Failed to compile vertex shader: " +
          this.gl.getShaderInfoLog(vertexShader)
      );
    }

    this.gl.attachShader(program, vertexShader);

    const src = this.getAttribute("src") ?? `void main() {}`;

    this.gl.shaderSource(
      this.fragShader,
      `#version 300 es
      precision highp float;
      uniform vec2 u_resolution;
      uniform float u_time;
      uniform vec2 u_mouse;
      ${src}
    `
    );
    this.gl.compileShader(this.fragShader);

    if (!this.gl.getShaderParameter(this.fragShader, this.gl.COMPILE_STATUS)) {
      throw new Error(
        "Failed to compile fragment shader: " +
          this.gl.getShaderInfoLog(this.fragShader)
      );
    }

    this.gl.attachShader(this.program, this.fragShader);

    this.gl.linkProgram(program);

    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      throw new Error(
        "Failed to link program: " + this.gl.getProgramInfoLog(program)
      );
    }

    this.resolutionLocation = this.gl.getUniformLocation(
      program,
      "u_resolution"
    )!;

    this.timeLocation = this.gl.getUniformLocation(program, "u_time")!;
    this.mouseLocation = this.gl.getUniformLocation(program, "u_mouse")!;
  }

  private resize() {
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    const { width, height } = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.floor(width * devicePixelRatio);
    this.canvas.height = Math.floor(height * devicePixelRatio);
    this.style.width = `${width}px`;
    this.style.height = `${height}px`;

    if (!this.gl) {
      return;
    }

    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  connectedCallback() {}

  attributeChangedCallback(name: string) {
    if (name === "width" || name === "height") {
      this.width = parseInt(this.getAttribute("width") || "0");
      this.height = parseInt(this.getAttribute("height") || "0");
      this.resize();
    } else if (name === "src") {
      this.setupContext();
    }
  }
}

customElements.define("gl-shader", ShaderElement);
