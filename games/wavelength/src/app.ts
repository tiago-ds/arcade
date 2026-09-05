import P5 from "p5";
import "p5/lib/addons/p5.dom";
import {
    ARCH_MAP,
    ARCH_WIDTH,
    ARROW_BASE_RATIO,
    ARROW_HEIGHT_RATIO,
    BASE_HEIGHT_RATIO,
    COLORS,
    GRAB_RADIUS_RATIO,
    HUB_RATIO,
    LABEL_INSET_RATIO,
    LABEL_SIZE_RATIO,
    MAIN_SITE_URL,
    RIM_SCALE,
    SPIN_MAX,
    SPIN_MIN,
    WHEEL_FILL_HEIGHT,
    WHEEL_FILL_WIDTH,
} from "./constants";

// @ts-ignore
import "./styles.scss";

type Geometry = {
    pivotX: number;
    pivotY: number;
    baseHeight: number;
    wheelDiameter: number;
    grabRadius: number;
    arrowHeight: number;
    arrowBaseWidth: number;
    hubDiameter: number;
    labelInset: number;
    labelSize: number;
};

// The pivot sits on the horizon line, with a solid base bar below it covering
// the lower half of the wheel — that is what makes the board read as a
// half-dial.
const geometryFor = (p5: P5): Geometry => {
    const baseHeight = p5.height * BASE_HEIGHT_RATIO;
    const pivotY = p5.height - baseHeight;
    const wheelDiameter = Math.min(
        p5.width * WHEEL_FILL_WIDTH,
        pivotY * WHEEL_FILL_HEIGHT
    );

    return {
        pivotX: p5.width / 2,
        pivotY,
        baseHeight,
        wheelDiameter,
        grabRadius: wheelDiameter * GRAB_RADIUS_RATIO,
        arrowHeight: wheelDiameter * ARROW_HEIGHT_RATIO,
        arrowBaseWidth: wheelDiameter * ARROW_BASE_RATIO,
        hubDiameter: wheelDiameter * HUB_RATIO,
        labelInset: wheelDiameter * LABEL_INSET_RATIO,
        labelSize: wheelDiameter * LABEL_SIZE_RATIO,
    };
};

const setCursorType = (p5: P5, mouseInGrabArea: boolean) => {
    if (p5.mouseIsPressed && p5.mouseButton === p5.LEFT && mouseInGrabArea) {
        p5.cursor("grabbing");
    } else if (mouseInGrabArea) {
        p5.cursor("grab");
    } else {
        p5.cursor(p5.ARROW);
    }
};

const drawArches = (p5: P5, geometry: Geometry) => {
    p5.push();
    for (let i = 0; i < 5; i++) {
        p5.fill(ARCH_MAP[i]);
        p5.arc(
            0,
            0,
            geometry.wheelDiameter,
            geometry.wheelDiameter,
            0,
            ARCH_WIDTH
        );

        p5.push();
        p5.rotate(ARCH_WIDTH / 2);
        p5.translate(geometry.wheelDiameter / 2 - geometry.labelInset, 0);
        p5.rotate(90);
        p5.fill(COLORS.label);
        p5.textSize(geometry.labelSize);
        p5.textAlign(p5.CENTER, p5.CENTER);
        p5.text(`${2 + Math.min(i, 4 - i)}`, 0, 0);
        p5.pop();

        p5.rotate(ARCH_WIDTH);
    }
    p5.pop();
};

const drawWheel = (p5: P5, geometry: Geometry, rotation: number) => {
    p5.push();
    p5.translate(geometry.pivotX, geometry.pivotY);

    p5.fill(COLORS.frame);
    p5.circle(0, 0, geometry.wheelDiameter * RIM_SCALE);

    p5.fill(COLORS.dial);
    p5.circle(0, 0, geometry.wheelDiameter);

    p5.rotate(rotation);
    drawArches(p5, geometry);
    p5.rotate(180);
    drawArches(p5, geometry);
    p5.pop();
};

// The screen the guessing team sees: it hides the target band entirely.
const drawScreen = (p5: P5, geometry: Geometry) => {
    p5.push();
    p5.translate(geometry.pivotX, geometry.pivotY);
    p5.fill(COLORS.frame);
    p5.circle(0, 0, geometry.wheelDiameter * RIM_SCALE);
    p5.pop();
};

// Outlined so the needle stays readable wherever it crosses a target band.
const drawNeedle = (p5: P5, geometry: Geometry, rotation: number) => {
    p5.push();
    p5.translate(geometry.pivotX, geometry.pivotY);
    p5.rotate(rotation - 90);

    p5.stroke(COLORS.dial);
    p5.strokeWeight(geometry.wheelDiameter * 0.004);
    p5.strokeJoin(p5.ROUND);

    p5.fill(COLORS.needle);
    p5.triangle(
        -geometry.arrowBaseWidth / 2,
        0,
        geometry.arrowBaseWidth / 2,
        0,
        0,
        -geometry.arrowHeight
    );

    p5.stroke(COLORS.frame);
    p5.fill(COLORS.needle);
    p5.circle(0, 0, geometry.hubDiameter);
    p5.pop();
};

// The body of the board: it squares off the horizon and hides the half of the
// wheel that hangs below it.
const drawBase = (p5: P5, geometry: Geometry) => {
    p5.push();
    p5.fill(COLORS.frame);
    p5.rect(0, geometry.pivotY, p5.width, geometry.baseHeight);
    p5.pop();
};

const sketch = (p5: P5) => {
    let wheelRotation = 0;
    let needleRotation = 90;
    let screenClosed = true;
    let isNeedleDragging = false;
    let isWheelDragging = false;

    const fitToContainer = () => {
        const host = document.getElementById("app");
        if (host) {
            p5.resizeCanvas(host.clientWidth, host.clientHeight);
        }
    };

    p5.setup = () => {
        const host = document.getElementById("app");
        const canvas = p5.createCanvas(
            host ? host.clientWidth : 900,
            host ? host.clientHeight : 500
        );
        canvas.parent("app");

        p5.angleMode(p5.DEGREES);
        p5.textFont("Georgia");
        p5.noStroke();

        const screenToggle = document.getElementById(
            "toggle-screen"
        ) as HTMLInputElement | null;
        if (screenToggle) {
            screenClosed = screenToggle.checked;
            screenToggle.addEventListener("change", () => {
                screenClosed = screenToggle.checked;
            });
        }

        const spin = () => {
            wheelRotation = SPIN_MIN + Math.random() * (SPIN_MAX - SPIN_MIN);
            needleRotation = 90;
            if (screenToggle) {
                screenToggle.checked = true;
                screenClosed = true;
            }
        };

        document.getElementById("btn-spin")?.addEventListener("click", spin);
        document.getElementById("btn-next")?.addEventListener("click", spin);
    };

    p5.windowResized = fitToContainer;

    p5.mousePressed = () => {
        if (p5.mouseButton !== p5.LEFT) {
            return;
        }

        const geometry = geometryFor(p5);
        const onCanvas =
            p5.mouseX >= 0 &&
            p5.mouseX <= p5.width &&
            p5.mouseY >= 0 &&
            p5.mouseY <= p5.height;

        if (!onCanvas) {
            return;
        }

        const distanceToPivot = p5.dist(
            p5.mouseX,
            p5.mouseY,
            geometry.pivotX,
            geometry.pivotY
        );

        if (distanceToPivot < geometry.grabRadius) {
            isNeedleDragging = true;
        } else {
            isWheelDragging = true;
        }
    };

    p5.mouseReleased = () => {
        isNeedleDragging = false;
        isWheelDragging = false;
    };

    // Driven by the event rather than sampled in draw(), so a fast drag can't
    // start and end inside a single frame and get dropped.
    p5.mouseDragged = () => {
        const geometry = geometryFor(p5);

        if (isWheelDragging) {
            const previousAngle = p5.atan2(
                p5.pmouseY - geometry.pivotY,
                p5.pmouseX - geometry.pivotX
            );
            const currentAngle = p5.atan2(
                p5.mouseY - geometry.pivotY,
                p5.mouseX - geometry.pivotX
            );
            wheelRotation += currentAngle - previousAngle;
        }

        if (isNeedleDragging && p5.mouseY < geometry.pivotY) {
            const targetAngle =
                180 +
                p5.atan2(
                    p5.mouseY - geometry.pivotY,
                    p5.mouseX - geometry.pivotX
                );

            if (targetAngle >= 0 && targetAngle <= 180) {
                needleRotation = p5.constrain(targetAngle, 10, 170);
            }
        }
    };

    p5.draw = () => {
        const geometry = geometryFor(p5);
        p5.background(COLORS.background);

        const mouseInGrabArea =
            p5.dist(
                p5.mouseX,
                p5.mouseY,
                geometry.pivotX,
                geometry.pivotY
            ) < geometry.grabRadius;

        drawWheel(p5, geometry, wheelRotation);

        if (screenClosed) {
            drawScreen(p5, geometry);
        }

        drawBase(p5, geometry);
        drawNeedle(p5, geometry, needleRotation);
        setCursorType(p5, mouseInGrabArea);
    };
};

const setupScoreboard = () => {
    const scores = { a: 0, b: 0 };
    let round = 1;

    const render = () => {
        const scoreA = document.getElementById("score-a");
        const scoreB = document.getElementById("score-b");
        const roundValue = document.getElementById("round");

        if (scoreA) scoreA.textContent = `${scores.a}`;
        if (scoreB) scoreB.textContent = `${scores.b}`;
        if (roundValue) roundValue.textContent = `${round}`;
    };

    document.querySelectorAll<HTMLElement>("[data-score]").forEach((button) => {
        button.addEventListener("click", () => {
            const [team, delta] = button.dataset.score!.split(":");
            const key = team as "a" | "b";
            scores[key] = Math.max(0, scores[key] + Number(delta));
            render();
        });
    });

    document.getElementById("btn-next")?.addEventListener("click", () => {
        round += 1;
        render();
    });

    render();
};

const setupBackLink = () => {
    const backLink = document.getElementById("back-link");

    if (backLink instanceof HTMLAnchorElement) {
        backLink.href = MAIN_SITE_URL;
    }
};

setupBackLink();
setupScoreboard();
new P5(sketch);
