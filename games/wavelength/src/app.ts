import P5 from "p5";
import "p5/lib/addons/p5.dom";
import {
    ARCH_MAP,
    ARCH_WIDTH,
    ARROW_BASE_WIDTH,
    ARROW_HEIGHT,
    CANVAS_HEIGHT,
    CANVAS_WIDTH,
    GRAB_RADIUS,
    LABEL_INSET,
    WHEEL_DIAMETER,
    cx,
    cy,
} from "./constants";

// @ts-ignore
import "./styles.scss";
import p5 from "p5";

const setCursorType = (p5: P5, mouseInGrabArea: boolean) => {
    if (p5.mouseIsPressed && p5.mouseButton === p5.LEFT && mouseInGrabArea) {
        p5.cursor("grabbing");
    } else if (mouseInGrabArea) {
        p5.cursor("grab");
    } else {
        p5.cursor(p5.ARROW);
    }
};

const drawArches = (p5: P5) => {
    p5.push();
    for (let i = 0; i < 5; i++) {
        p5.fill(ARCH_MAP[i]);
        p5.arc(0, 0, WHEEL_DIAMETER, WHEEL_DIAMETER, 0, ARCH_WIDTH);

        p5.push();
        p5.rotate(ARCH_WIDTH / 2);
        p5.translate(WHEEL_DIAMETER / 2 - LABEL_INSET, 0);
        p5.rotate(90);
        p5.fill("black");
        p5.textAlign(p5.CENTER, p5.CENTER);
        p5.text(`${2 + Math.min(i, 4 - i)}`, 0, 0);
        p5.pop();

        p5.rotate(ARCH_WIDTH);
    }
    p5.pop();
    p5.fill("white");
};

const drawArrow = (p5: P5, rotation: number) => {
    p5.push();
    p5.translate(cx, CANVAS_HEIGHT);

    p5.rotate(rotation - 90);

    p5.fill(200, 0, 0);
    p5.noStroke();

    p5.triangle(
        -ARROW_BASE_WIDTH / 2,
        0,
        ARROW_BASE_WIDTH / 2,
        0,
        0,
        -ARROW_HEIGHT
    );

    p5.fill(50, 50, 50);
    p5.circle(0, 0, ARROW_BASE_WIDTH * 1.5);

    p5.pop();
};

const drawCover = (p5: P5) => {
    p5.push();
    p5.translate(cx, CANVAS_HEIGHT);
    p5.fill("black");
    p5.circle(0, 0, WHEEL_DIAMETER * 1.05);
    p5.pop();
};

const drawCoverPaddles = (p5: P5) => {
    p5.push();
    p5.translate(cx, CANVAS_HEIGHT);
    p5.fill("black");
    p5.arc(0, 0, WHEEL_DIAMETER * 1.05, WHEEL_DIAMETER * 1.05, 180, 190);
    p5.arc(0, 0, WHEEL_DIAMETER * 1.05, WHEEL_DIAMETER * 1.05, 350, 360);
    p5.pop();
};

const sketch = (p5: P5) => {
    // State variables
    let wheelCumulativeRotation = 0;
    let needleRotation = 90;
    let coverLabels = false;
    let isNeedleDragging = false;

    p5.setup = () => {
        const canvas = p5.createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
        p5.angleMode(p5.DEGREES);

        const checkbox = p5.createCheckbox("Hide Labels", coverLabels);
        checkbox.position(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
        checkbox.mouseClicked(() => (coverLabels = !coverLabels));

        canvas.parent("app");
    };

    p5.mousePressed = () => {
        const mouseInGrabArea =
            p5.dist(p5.mouseX, p5.mouseY, cx, CANVAS_HEIGHT) < GRAB_RADIUS;

        if (p5.mouseButton === p5.LEFT && mouseInGrabArea) {
            isNeedleDragging = true;
        }
    };

    p5.mouseReleased = () => {
        if (p5.mouseButton === p5.LEFT) {
            isNeedleDragging = false;
        }
    };

    p5.draw = () => {
        p5.background("gray");
        p5.resetMatrix();

        const mouseInGrabArea =
            p5.dist(p5.mouseX, p5.mouseY, cx, CANVAS_HEIGHT) < GRAB_RADIUS;

        if (
            p5.mouseIsPressed &&
            p5.mouseButton === p5.LEFT &&
            !isNeedleDragging
        ) {
            const prevAngle = p5.atan2(p5.pmouseY - cy, p5.pmouseX - cx);
            const currAngle = p5.atan2(p5.mouseY - cy, p5.mouseX - cx);
            const delta = currAngle - prevAngle;
            wheelCumulativeRotation += delta;
        }

        // Draw the wheel base
        p5.push();
        p5.translate(cx, CANVAS_HEIGHT);
        p5.fill("black");
        p5.circle(0, 0, WHEEL_DIAMETER * 1.05);
        p5.pop();

        // Draw the rotating wheel
        p5.push();
        p5.circle(cx, CANVAS_HEIGHT, WHEEL_DIAMETER);
        p5.translate(cx, CANVAS_HEIGHT);
        p5.rotate(wheelCumulativeRotation);
        drawArches(p5);
        p5.rotate(180);
        drawArches(p5);
        p5.pop();

        // Draw the cover
        if (coverLabels) {
            drawCover(p5);
        }

        // Logic to the needle rotation
        if (
            p5.mouseIsPressed &&
            p5.mouseButton === p5.LEFT &&
            isNeedleDragging
        ) {
            const targetAngle = p5.atan2(
                p5.mouseY - CANVAS_HEIGHT,
                p5.mouseX - cx
            );

            if (p5.mouseY < CANVAS_HEIGHT) {
                let newAngle = 180 + targetAngle;

                if (newAngle >= 0 && newAngle <= 180) {
                    const constrainedAngle = p5.constrain(newAngle, 10, 170);
                    needleRotation = constrainedAngle;
                }
            }
        }
        setCursorType(p5, mouseInGrabArea);

        drawArrow(p5, needleRotation);
        drawCoverPaddles(p5);
    };
};

new P5(sketch);
