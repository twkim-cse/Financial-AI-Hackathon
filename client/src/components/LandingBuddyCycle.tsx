const poses = [0, 1, 2, 3];

export default function LandingBuddyCycle() {
  return (
    <div className="landing-buddy-cycle" aria-hidden="true">
      {poses.map(pose => (
        <span className={`landing-buddy-pose pose-${pose}`} key={pose} />
      ))}
    </div>
  );
}
