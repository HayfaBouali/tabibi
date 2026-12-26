import { Component } from 'react';

// Évite la page blanche si une réponse n'a pas la forme attendue (voir src/api/reel.js).
export default class GardeFou extends Component {
  state = { erreur: null };

  static getDerivedStateFromError(erreur) {
    return { erreur };
  }

  render() {
    if (!this.state.erreur) return this.props.children;
    return (
      <div role="alert" className="card mx-auto max-w-lg p-6 text-center">
        <h2 className="font-extrabold text-red-700">Cette page n’a pas pu s’afficher</h2>
        <p className="mt-2 text-xs text-slate-500">{String(this.state.erreur)}</p>
        <button className="btn btn-secondary mt-4" onClick={() => window.location.reload()}>Recharger</button>
      </div>
    );
  }
}
