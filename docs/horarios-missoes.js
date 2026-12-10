function missaoNoHorario(horario,minuto){
 if(horario==null)return true;
 const {inicio,fim}=horario;
 const formato=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
 if(!formato.test(inicio)||!formato.test(fim)||inicio===fim)return false;
 return inicio<fim?minuto>=inicio&&minuto<fim:minuto>=inicio||minuto<fim
}

function horarioDeInicio(horario){
 return 'Início das '+horario.inicio+' às '+horario.fim+' · hora de Luanda'
}
