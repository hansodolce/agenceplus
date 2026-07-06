import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Target, Eye, Heart } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-gray-100 sticky top-0 bg-white/90 backdrop-blur z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-xl">
            <img src="/pwa-icon.svg" alt="AgencePlus" className="h-8 w-8 rounded-lg" />
            AgencePlus
          </Link>
          <nav className="flex items-center gap-6">
            <Link to="/login"><Button variant="ghost" size="sm">Connexion</Button></Link>
            <Link to="/register"><Button size="sm">Essai gratuit</Button></Link>
          </nav>
        </div>
      </header>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">À propos d'AgencePlus</h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            AgencePlus est un ERP immobilier conçu pour simplifier la gestion des agences immobilières,
            propriétaires et gestionnaires de biens au Sénégal et en Afrique.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <div className="text-center p-6">
            <Target className="h-10 w-10 text-primary mx-auto mb-4" />
            <h3 className="font-bold text-lg mb-2">Notre Mission</h3>
            <p className="text-gray-600 text-sm">Fournir aux professionnels de l'immobilier des outils modernes pour gérer efficacement leur activité.</p>
          </div>
          <div className="text-center p-6">
            <Eye className="h-10 w-10 text-primary mx-auto mb-4" />
            <h3 className="font-bold text-lg mb-2">Notre Vision</h3>
            <p className="text-gray-600 text-sm">Devenir la référence en matière de gestion immobilière en Afrique francophone.</p>
          </div>
          <div className="text-center p-6">
            <Heart className="h-10 w-10 text-primary mx-auto mb-4" />
            <h3 className="font-bold text-lg mb-2">Nos Valeurs</h3>
            <p className="text-gray-600 text-sm">Innovation, simplicité, fiabilité et un support client exceptionnel.</p>
          </div>
        </div>

        <div className="bg-gray-50 rounded-2xl p-8 md:p-12">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Notre Histoire</h2>
          <p className="text-gray-600 leading-relaxed mb-4">
            AgencePlus est né du constat que les agences immobilières africaines utilisaient des outils
            inadaptés — Excel, carnets physiques ou logiciels étrangers ne répondant pas aux spécificités
            locales.
          </p>
          <p className="text-gray-600 leading-relaxed mb-4">
            Nous avons développé une plateforme qui prend en compte les particularités du marché :
            gestion des charges locatives, reversements aux propriétaires, génération de documents
            conformes à la réglementation locale.
          </p>
          <p className="text-gray-600 leading-relaxed">
            Aujourd'hui, AgencePlus est utilisé par des agences et propriétaires à travers le Sénégal
            et continue d'évoluer pour répondre aux besoins de ses utilisateurs.
          </p>
        </div>
      </section>

      <footer className="bg-gray-900 text-gray-400 py-8 text-center text-sm">
        &copy; {new Date().getFullYear()} AgencePlus. Tous droits réservés.
      </footer>
    </div>
  );
}
