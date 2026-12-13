import SocialBrandIcon from "@/components/social-brand-icon";
import { SOCIAL_PROFILES } from "@/lib/social-profiles";

export default function FooterSocialLinks() {
  return (
    <div className="mt-5">
      <h4 className="font-heading mb-3 text-sm font-bold uppercase tracking-wider text-primary">
        Suivez-nous
      </h4>
      <ul aria-label="Réseaux sociaux SOS Santé" className="flex flex-wrap gap-1">
        {SOCIAL_PROFILES.map((profile) => (
          <li key={profile.label}>
            <a
              href={profile.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`SOS Santé sur ${profile.label} (nouvel onglet)`}
              title={profile.label}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-secondary/45 text-secondary transition-colors hover:border-primary-container hover:bg-primary-container hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-container"
            >
              <SocialBrandIcon platform={profile.label} />
              <span className="sr-only">{profile.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
