import{createContext,useContext,useEffect,useState}from"react";import api from"./services/api";const C=createContext();
export function Provider({children}){const[user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem("collab_user"))}catch{return null}});
	useEffect(()=>{const theme=user?.theme||"light";document.documentElement.dataset.theme=theme;localStorage.setItem("collab_theme",theme)},[user?.theme]);
	const login=(token,u)=>{localStorage.setItem("collab_token",token);localStorage.setItem("collab_user",JSON.stringify(u));setUser(u)};
	const logout=async()=>{try{await api.post("/auth/logout")}catch{}localStorage.clear();setUser(null);location.href="/login"};
	return <C.Provider value={{user,setUser,login,logout}}>{children}</C.Provider>}
export const useAuth=()=>useContext(C);