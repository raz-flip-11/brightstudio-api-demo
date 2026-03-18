import { BrandLogo } from './BrandLogo';

export function AppBrand() {
  return (
    <div className="brand">
      <BrandLogo />
      <div>
        <p className="brand-title">Bright Studio</p>
        <p className="brand-subtitle">Interactive publishing workspace</p>
      </div>
    </div>
  );
}
